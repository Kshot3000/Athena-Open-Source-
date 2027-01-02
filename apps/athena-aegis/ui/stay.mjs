/**
 * STAY-READY-1: closing her window can leave her by the clock, ready.
 *
 * Windows holds the icon, the X and starting with the PC (src-tauri/src/stay.rs).
 * Here is what only the page knows: whether something is going on, whether the
 * question on closing is worth asking, and when her brain may give the memory of
 * this PC back. The choice itself stands on the native side, because it has to be
 * known before anybody has said who they are.
 */

/** Out of sight with nothing to do for this long, and her brain leaves the graphics card. */
import { RegExp } from "./kept-pattern.mjs";
import { plainTrouble } from "./trouble.mjs";
export const REST_MS = 10 * 60_000;
const LOOK_MS = 30_000;

const tidy = text => String(text ?? "").trim().toLowerCase().replace(/[’]/g, "'").replace(/[?.!\s]+$/, "")
  .replace(/^(?:(?:hey |ok(?:ay)? )?athena,? )?(?:(?:can|could|would|will) you |i want you to |i(?:'d| would) like you to |(?:and )?(?:always |just )*)?(?:please )?/, "").replace(/ please$/, "");
const any = (...lines) => new RegExp(`^(?:${lines.join("|")})$`);
const PC = "(?:(?:my |the |this )?(?:pc|computer|laptop|machine|desktop|windows))", ON = `${PC} (?:is )?(?:starts?(?: up)?|boots?(?: up)?|turns? on|comes on|turned on|started|on)`;
const CLOSED = "(?:when(?:ever)?|if|after|even (?:when|if|after)) (?:i |it's |it is )?(?:close|closed|shut|x out(?: of)?|hit (?:the )?x)(?: (?:you|it|this|athena|your window|the window|the app|this window|this app|down))*";
const BACK = "(?:in |to )(?:the )?(?:(?:system |windows )?tray|background|taskbar corner|notification area)|(?:by|near|next to|beside) (?:the|my) clock", HER = "(?: (?:you|yourself|athena|it|this|the app|this app|the window))?";
const RUN = `(?:stay|remain|keep(?: yourself| athena)?|go on|continue)(?: on)?(?: (?:ready|running|open|on|active|awake|alive|listening|going))?`;
// "Start Spotify with Windows" is about another program.
const LOGIN = `(?:start|open|launch|run|load|boot|wake|turn on|come on|be ready|be there|be on)(?: up)?${HER}(?: up)?(?: (?:by yourself|automatically|on your own))?`;
const AT_LOGIN = `(?:with (?:my )?${PC}|(?:when(?:ever)?|each time|every time|as soon as) (?:i (?:turn on|start|boot|switch on)(?: up)? ${PC}|i turn ${PC} on|i (?:log|sign) in|${ON})|(?:at|on) (?:startup|start-up|start up|boot|login|log-in|sign-in))(?: (?:by yourself|automatically))?`;
const STAY = any(`${RUN} (?:${BACK})(?: ${CLOSED})?`, `${RUN} ${CLOSED}`, `(?:run|work|sit|live|minimi[sz]e|close|hide|go)${HER} (?:${BACK})(?: ${CLOSED})?`, `(?:don't|do not|never) (?:quit|exit|stop|close|end|turn off|shut down)(?: completely)? ${CLOSED}`, "(?:turn on|switch on|enable) (?:always ready|(?:the )?tray(?: icon)?|(?:running in )?(?:the )?background(?: mode)?)");
const LEAVE = any(`(?:don't|do not|never|stop) (?:stay(?:ing)?|run(?:ning)?|keep(?:ing)?|remain(?:ing)?|work(?:ing)?|sit(?:ting)?|hid(?:e|ing)|go(?:ing)?|minimi[sz](?:e|ing))${HER}(?: (?:ready|running|open|on|active))? (?:${BACK}|${CLOSED})(?: ${CLOSED})?`, `(?:quit|exit|end|stop|turn off|shut down|close)(?: (?:yourself|athena|everything))?(?: (?:completely|fully|for real|all the way|down))* ${CLOSED}`, "(?:turn off|switch off|disable) (?:always ready|(?:the )?tray(?: icon)?|(?:running in )?(?:the )?background(?: mode)?)");
const WITH = any(`${LOGIN} ${AT_LOGIN}`, "(?:turn on|switch on|enable) (?:auto(?:matic)?(?:ally)? ?-?start|start(?:ing)? with windows|start on login)");
const NOT_WITH = any(`(?:don't|do not|never) ${LOGIN} ${AT_LOGIN}`, `stop (?:starting|opening|launching|running|loading|coming on|booting)(?: up)?${HER}(?: up)?(?: (?:by yourself|automatically|on your own))? ${AT_LOGIN}`, "(?:turn off|switch off|disable) (?:auto(?:matic)?(?:ally)? ?-?start|start(?:ing)? with windows|start on login)");
const OPEN = any(`(?:do|are|can|will|could) you (?:still )?(?:${RUN}|run|running|work|start|open|launch|there)(?: up)?(?: (?:by yourself|automatically))? (?:${BACK}|${CLOSED}|${AT_LOGIN})`, `(?:what happens|what do you do|are you still (?:there|on|running|listening)) ${CLOSED}`, `(?:how do i|how can i) (?:keep you (?:running|open|ready|on)|make you (?:start|open|run|launch|stay)).{0,60}`, `(?:why do|why did) you (?:start|open|launch|run) ${AT_LOGIN}`);
const ASKS_LOGIN = new RegExp(`\\b${AT_LOGIN}$`);
/** "Stay ready when I close you", "start with Windows", "don't run in the background". */
export function parseStayRequest(content) {
  const text = tidy(content); if (!text || text.length > 110) return null;
  if (/^\s*(?:open |show me )?always ready[.?!]?\s*$/i.test(content)) return { do: "open" };
  return NOT_WITH.test(text) ? { do: "nologin" } : LEAVE.test(text) ? { do: "leave" } : STAY.test(text) ? { do: "stay" } : WITH.test(text) ? { do: "login" } : OPEN.test(text) ? { do: "open", ...(ASKS_LOGIN.test(text) ? { about: "login" } : {}) } : null;
}
/** "Do you start with Windows?" and "do you stay when I close you?" are two questions. */
export function stayAnswer({ about }, { on, login }) {
  const there = "You can change that in the window I just opened.";
  if (about !== "login") return `${on ? "Yes. When you close my window I stay by the clock." : "Not yet. When you close my window, I close too."} ${there}`;
  if (login === "on") return `Yes. I start with Windows, quietly, by the clock at the bottom right. ${there}`;
  if (login === "blocked") return "Not at the moment. Windows has me switched off in its own list of startup apps. Say “start with Windows” and I open that list for you.";
  if (!login) return "No. This version of me can't start with Windows.";
  return "No, I only start when you open me. Say “start with Windows” if you want that, or turn it on in the window I just opened.";
}

/** "your key, dictation and your routines" */
export const inOneLine = (names, and = "and") => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} ${and} ${names.at(-1)}`;

/**
 * @param {object} host `invoke`, `listen`, `now()`,
 *   `words()` the icon's words in the owner's language: { open, ask, quit, tip },
 *   `uses()` names what they use that needs her running (the question is asked only then),
 *   `listens()` something the owner started has the microphone (notes, the translator): then she is only minimized,
 *   `quieten()` puts down what must not go on unseen: her voice, a talk, the camera,
 *   `free()` nothing would be lost if she closed for an update and came back,
 *   `idle()` her brain is loaded and nothing needs it now or soon, `rest()` lets it go, `wake()` loads it again,
 *   `ask()` shows the question, `changed()` after anything changed
 */
export function createStay(host) {
  const now = () => host.now?.() ?? Date.now();
  let is = { on: false, asked: false, login: null, hidden: false, quiet: false }, resting = false, going = null, used = now(), told = "", timer = null, lent = false;
  const take = state => { is = { ...is, ...state }; host.changed?.(); return is; };
  const call = async (name, args) => take(await host.invoke(name, args));

  /** The icon's words, and whether the X should ask. Only when something changed. */
  async function tell() {
    const words = host.words(), ask = !is.on && !is.asked && host.uses().length > 0, line = JSON.stringify([words, ask, is.on]);
    if (line === told) return;
    told = line;
    try { await host.invoke("stay_words", { words, ask }); } catch { told = ""; }
  }
  /** Her brain is on its way back, whoever called it. */
  function up() { used = now(); if (resting) { resting = false; host.changed?.(); } }
  /** Her brain, back in memory. It takes a few seconds, so this is called as soon as somebody may ask. */
  function wake() {
    const was = resting; up();
    if (was) void host.wake();
  }
  function look() {
    void tell();
    if (!is.hidden || resting) return;
    if (!host.idle()) { used = now(); return; }
    if (now() - used < REST_MS) return;
    resting = true;
    going = Promise.resolve(host.rest()).catch(() => { up(); });
    host.changed?.();
  }

  const did = {
    async close() {
      if (!is.on) { await host.invoke("stay_close", { how: "ask", free: false }); return host.ask(); }
      if (host.listens()) return host.invoke("stay_close", { how: "small", free: false });
      host.quieten();
      return host.invoke("stay_close", { how: "hide", free: host.free() });
    },
    hidden() { used = now(); host.quieten(); take({ hidden: true }); },
    shown() { take({ hidden: false, quiet: false }); wake(); host.shown?.(); },
  };

  return {
    get on() { return is.on; }, get login() { return is.login; }, get hidden() { return is.hidden; }, get resting() { return resting; },
    /** Windows started her and nobody has opened her yet. Her brain waits until somebody needs it. */
    get quiet() { return is.quiet; },
    async start() {
      await host.listen("stay", ({ payload }) => void Promise.resolve(did[payload?.do]?.()).catch(() => {}));
      try { await call("stay_state"); } catch { return; }
      if (is.quiet) resting = true;
      await tell();
      timer = setInterval(look, LOOK_MS); timer.unref?.();
    },
    /** Settles once her brain has let go of the memory. It can only be loaded again after that. */
    get gone() { return going; },
    look, wake, up, tell,
    turn: on => { lent = false; return call("stay_set", { on }).finally(tell); },
    /**
     * STAY-PAIR-1: she starts with Windows to her icon by the clock, so this needs "stay ready" and switches
     * it on. On a real PC that happened without a word, and it stayed on when this went off again.
     * Settles with "lent" when it switched "stay ready" on for this, and with "back" when it gave it back.
     */
    async startWith(on) {
      const ready = is.on;
      try {
        await call("stay_login", { on });
        if (on) return (lent = !ready && is.on) ? "lent" : "";
        if (!lent) return "";
        lent = false; await call("stay_set", { on: false }); return "back";
      } finally { await tell(); }
    },
    /** The answer to the question: "hide" and "end" are remembered, "stay" leaves the window open. */
    async answer(how) {
      if (how === "stay") return host.invoke("stay_close", { how, free: false });
      lent = false;
      try { await call("stay_set", { on: how === "hide" }); } catch (error) { if (how === "hide") { await host.invoke("stay_close", { how: "stay", free: false }); throw error; } }
      if (how === "hide") host.quieten();
      return host.invoke("stay_close", { how, free: false });
    },
  };
}

/** The window under Settings, and the question when her window closes. */
export function createStayView(root, question, stay, { say = text => text, uses = () => [], openStartup = () => {}, listening = () => false } = {}) {
  const of = node => Object.fromEntries([...node.querySelectorAll("[data-stay]")].map(part => [part.dataset.stay, part])), ui = of(root), ask = of(question);
  function draw(status = "") {
    ui.on.setAttribute("aria-checked", String(stay.on));
    ui.login.setAttribute("aria-checked", String(stay.login === "on" || stay.login === "blocked"));
    ui.with.hidden = stay.login === null;
    ui.blocked.hidden = stay.login !== "blocked";
    ui.hears.hidden = !listening();
    ui.status.textContent = status;
  }
  const flip = work => async () => { try { draw(say(await work() ?? "")); } catch (error) { draw(plainTrouble(error)); } };
  ui.on.addEventListener("click", flip(async () => { const started = stay.login === "on" || stay.login === "blocked"; await stay.turn(!stay.on); return started && !stay.on ? "She no longer starts with Windows either: without her icon by the clock there is nothing to start to." : ""; }));
  ui.login.addEventListener("click", flip(async () => ({ lent: "“Stay ready” is on too: she starts to her icon by the clock, so it has to be there.", back: "“Stay ready” is off again, as it was before." })[await stay.startWith(!["on", "blocked"].includes(stay.login))]));
  ui.startup.addEventListener("click", () => openStartup());
  ui.close.addEventListener("click", () => root.close());

  let answered = true;
  const answer = how => async () => { answered = true; question.close(); try { await stay.answer(how); } catch (error) { root.showModal(); draw(plainTrouble(error)); } };
  ask.stay.addEventListener("click", answer("hide"));
  ask.end.addEventListener("click", answer("end"));
  // Esc and a click beside it: the window stays open, and she asks another time.
  question.addEventListener("close", () => { if (!answered) { answered = true; void stay.answer("stay"); } });
  return {
    draw,
    open(status = "") { draw(status); if (!root.open) root.showModal(); },
    ask() {
      ask.uses.textContent = inOneLine(uses().map(say), say("and"));
      ask.hears.hidden = !listening();
      answered = false; if (!question.open) question.showModal(); ask.stay.focus();
    },
  };
}
