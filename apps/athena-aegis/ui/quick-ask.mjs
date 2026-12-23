/**
 * ANYWHERE-1: ask her from any program with one key.
 *
 * Windows tells her when that key is pressed (src-tauri/src/quick_ask.rs) and
 * the bar opens over the other program. The question is asked here, in the main
 * window, as if it had been typed: in a chat of its own, with the same reminders,
 * lists, tools and permissions. The bar is only told what to show.
 */
export const QUICK_KEY = "athena.quick-ask.v1";
/** Tried in this order until one is free. The next two belong to other helpers on many PCs. */
export const FIRST_KEYS = Object.freeze(["Alt+Shift+Space", "Ctrl+Alt+Space", "Ctrl+Alt+Enter"]);
// A question within this time goes on in the same chat.
const GO_ON = 10 * 60_000, EVERY = 70;

const KEY = /^(?=Ctrl|Alt)(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:Space|Enter|F\d{1,2}|[A-Z0-9])$/;
export function readQuick(raw) { return { on: raw?.on !== false, key: KEY.test(raw?.key ?? "") ? raw.key : "", used: raw?.used === true }; }
/** "Alt + Shift + Space" */
export const keyWords = key => key.split("+").join(" + ");
/** The key someone just pressed as "Ctrl+Alt+K", "" while only Ctrl, Alt or Shift is down, null for one that can't be used. */
export function keyOf(event) {
  if (["Control", "Alt", "Shift", "AltGraph", "Meta"].includes(event.key)) return "";
  const letter = /^[a-z0-9]$/i.test(event.key) ? event.key : /^(?:Key([A-Z])|Digit(\d))$/.exec(event.code)?.slice(1).find(Boolean);
  const last = event.code === "Space" ? "Space" : event.key === "Enter" ? "Enter" : /^F\d{1,2}$/.test(event.key) ? event.key : letter?.toUpperCase();
  return !last || event.metaKey || !(event.ctrlKey || event.altKey) ? null : `${event.ctrlKey ? "Ctrl+" : ""}${event.altKey ? "Alt+" : ""}${event.shiftKey ? "Shift+" : ""}${last}`;
}

const tidy = text => String(text ?? "").trim().toLowerCase().replace(/[’]/g, "'").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey |ok(?:ay)? )?athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/ please$/, "");
const KEYNAME = "(?:hot ?key|shortcut|short ?cut key|keyboard shortcut|quick key)", ELSEWHERE = "(?:from )?(?:in )?(?:(?:any|every|other|another) (?:program|app|application|window|place)s?|anywhere|outside (?:of )?(?:athena|the app|this app))";
const OPEN = [new RegExp(`^(?:how (?:do|can|could) i|can i|let me|i want to) (?:ask|use|open|call|get|reach|talk to|start)(?: you| athena)?(?: a question)? ${ELSEWHERE}$`), new RegExp(`^(?:(?:what(?:'s| is)|show me|change|set|open)(?: up)? )?(?:the |your |my |a )?${KEYNAME}(?: (?:for|to) (?:you|athena|ask(?:ing)? you|open you|call you))?$`), /^(?:open |show (?:me )?)?ask from anywhere$/];
const FLIP = new RegExp(`^(?:turn|switch) (on|off) (?:the |your )?(?:${KEYNAME}|ask from anywhere)$|^(?:turn|switch) (?:the |your )?(?:${KEYNAME}|ask from anywhere) (on|off)$`);
/** "How do I ask you from another program?", "turn off the hotkey". */
export function parseAnywhereRequest(content) {
  const text = tidy(content); if (!text || text.length > 90) return null;
  const flip = FLIP.exec(text); if (flip) return { do: (flip[1] ?? flip[2]) === "on" ? "on" : "off" };
  return OPEN.some(ask => ask.test(text)) ? { do: "open" } : null;
}

/** What the bar shows. `messages` are the ones since the question. */
export function snapshotOf({ messages = [], waiting = null, note = "", busy = false, pending = false, draft = "", approval = "", ear = "", canTalk = false, still = false, refused = false } = {}) {
  if (waiting !== null) messages = []; // the last answer is not the one to this question
  const you = waiting ?? messages.find(m => m.role === "user")?.content ?? "", said = messages.filter(m => m.role === "assistant").map(m => m.content);
  if (busy && draft.trim() && waiting === null) said.push(draft);
  const text = said.join("\n\n"), phase = approval ? "ok" : waiting !== null || pending ? "wait" : busy ? (draft.trim() ? "write" : "think") : you || text || note ? "done" : "rest";
  return { phase, you, text, ear, canTalk, still, refused,
    note: approval ? `She needs your OK first: ${approval}` : waiting !== null ? "She is finishing something else first. Then it's your turn." : pending ? "She is waking up. Your question goes out by itself." : phase === "done" ? note : "" };
}

/**
 * The main window's half.
 * @param {object} host `state()` what she is doing, `current()` the chat in sight,
 * `fresh()` starts one, `select(chat)`, `has(chat)`, `send(words)`, `stop()`, `talk()`,
 * `quiet()` ends talk and voice, `view()` names what lies over the chat (a list), `page(url)`,
 * `look()` the owner's text size in percent and contrast, `typed()` and `clear()` its Ask bar, `focus()`, `show(chat)`, `invoke`, `listen`, `storage()`, `now()`
 */
export function createQuickAsk(host) {
  const now = () => host.now?.() ?? Date.now();
  let settings = read(), key = "", failed = false, open = false, chat = null, from = 0, asked = 0, waiting = null, note = "", refused = false, spoke = false, over = [], sent = "", phase = "", sentAt = 0, later = 0, turn = 0;

  function read() { try { return readQuick(JSON.parse(host.storage()?.getItem(QUICK_KEY) ?? "null")); } catch { return readQuick(null); } }
  function keep() { try { host.storage()?.setItem(QUICK_KEY, JSON.stringify(settings)); return true; } catch { return false; } }
  /** Hold the key: the owner's own, or the first of ours that is free. */
  async function hold(keys = settings.key ? [settings.key, ...FIRST_KEYS] : FIRST_KEYS) {
    try { key = await host.invoke("quick_ask_keys", { keys: settings.on ? [...new Set(keys)] : [], ready: settings.used }) ?? ""; }
    catch (error) { key = ""; throw error; }
    finally { failed = settings.on && !key; }
    return key;
  }

  /** The chat for the next question: the last one from the bar while it is warm, or a new one. */
  function pick() {
    if (chat && host.has(chat) && !chat.draft?.trim() && now() - asked < GO_ON) { if (host.current() !== chat) host.select(chat); return chat; }
    const here = host.current();
    chat = here && !here.messages.length && !host.typed() ? here : host.fresh();
    from = chat?.messages.length ?? 0;
    return chat;
  }
  function reset() { chat = null; from = 0; waiting = null; note = ""; refused = false; }
  async function ask(words) {
    const { busy, pending } = host.state(), mine = ++turn;
    note = ""; refused = false;
    if (busy || pending) { waiting = words; return sync(); }
    waiting = null;
    const thread = pick(); if (!thread) { waiting = words; return sync(); }
    from = thread.messages.length; asked = now(); over = host.view(); spoke = false;
    const done = host.send(words);
    sync();
    await done;
    if (mine !== turn) return;
    // "New chat" and "delete this chat" leave another one behind.
    if (host.current() !== chat) { chat = host.current(); from = chat?.messages.length ?? 0; }
    const after = host.state();
    if (chat && chat.messages.length <= from && !after.pending && !after.busy) { note = after.hint || "That did not go out. Try again."; refused = host.typed().trim() === words.trim(); if (refused) host.clear(); }
    asked = now(); sync();
  }

  function snapshot() {
    const s = host.state(), mine = chat && host.current() === chat;
    if (spoke && chat) { const at = chat.messages.findLastIndex(m => m.role === "user"); if (at > from) from = at; }
    return { ...snapshotOf({ messages: chat?.messages.slice(from) ?? [], waiting, note: note || (spoke && !s.ear ? s.hint : ""), refused, busy: mine && s.busy, pending: mine && s.pending, draft: mine ? s.draft : "", approval: mine ? s.approval : "", ear: mine ? s.ear : "", canTalk: s.canTalk, still: s.still }), ...(host.look ? { look: host.look() } : {}) };
  }
  /** What comes next is in the main window, such as Windows' print window. */
  function front() { if (open) { open = false; void host.invoke("quick_ask_open"); } }
  /** After anything changed. It costs nothing while the bar is not in use. */
  function sync() {
    if (waiting !== null) { const { busy, pending } = host.state(); if (!busy && !pending) { const words = waiting; waiting = null; setTimeout(() => void ask(words)); return; } }
    if (!open) return;
    // What she opened is in the main window, so that comes to the front.
    const view = host.view();
    if (chat && view.some(name => !over.includes(name)) && (host.state().busy || now() - asked < 4000)) { over = view; return front(); }
    const next = snapshot(), line = JSON.stringify(next);
    if (line === sent) return;
    // Only her writing comes fast; everything else is shown at once.
    const kind = `${next.phase} ${next.ear} ${next.note}`, wait = EVERY - (now() - sentAt);
    if (kind === phase && wait > 0) { later ||= setTimeout(() => { later = 0; sync(); }, wait); return; }
    clearTimeout(later); later = 0; sent = line; phase = kind; sentAt = now();
    void Promise.resolve(host.invoke("quick_ask_show", { state: next })).catch(() => {});
  }

  const did = {
    shown() {
      open = true; sent = "";
      if (chat && (!host.has(chat) || now() - asked > GO_ON) && !host.state().busy) reset();
      over = host.view();
      if (!settings.used) { settings.used = true; keep(); }
      sync();
    },
    hello() { sent = ""; sync(); },
    hidden() { open = false; if (spoke) { spoke = false; host.quiet(); } },
    ask: words => void ask(words),
    stop() { if (waiting !== null) { waiting = null; sync(); } else host.stop(); },
    fresh() { reset(); sync(); },
    talk() { if (host.state().busy || !pick()) return; note = ""; refused = false; from = chat.messages.length; asked = now(); over = host.view(); spoke = true; host.talk(); sync(); },
    link(url) { front(); host.page(url); },
    here: () => host.focus(),
    open() { open = false; spoke = false; if (chat && host.has(chat) && chat.messages.length) host.show(chat); host.focus(); },
  };

  return {
    get key() { return key; }, get on() { return settings.on; }, get failed() { return failed; }, get used() { return settings.used; },
    /** A question from the bar that has not gone out yet: it must not wait for the main window to be seen. */
    get waits() { return waiting !== null || !!chat && host.current() === chat && !!host.state().pending; },
    sync, front,
    async start() {
      await host.listen("quick-ask", ({ payload }) => did[payload?.do]?.(payload.words));
      await hold().catch(() => {});
    },
    async turn(on) { settings.on = on; const kept = keep(); await hold().catch(() => {}); return kept; },
    /** Give the key back while the owner presses a new one. */
    rest: () => host.invoke("quick_ask_keys", { keys: [], ready: false }),
    again: () => hold().catch(() => ""),
    /** Says whether this key is hers now; if not, she keeps the old one. */
    async change(wish) {
      const old = settings.key || key, got = await hold([wish, ...(old ? [old] : []), ...FIRST_KEYS]);
      if (got === wish) { settings.key = wish; keep(); return true; }
      return false;
    },
    try: () => host.invoke("quick_ask_try"),
  };
}

/** The small window with the key in it. `works` says what the key does. */
export function createQuickView(root, quick, { works = key => `${key} opens the bar now.`, drawn = () => {} } = {}) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-quick]")].map(node => [node.dataset.quick, node]));
  let asking = false;
  function draw(status = "") {
    ui.switch.setAttribute("aria-checked", String(quick.on));
    ui.keys.replaceChildren(...(asking ? [] : quick.key.split("+").filter(Boolean)).map(part => { const key = document.createElement("kbd"); key.textContent = part === "Space" ? "Space bar" : part; return key; }));
    ui.keys.hidden = !quick.on; ui.change.hidden = !quick.on; if (ui.try) ui.try.hidden = !quick.on || asking;
    ui.change.textContent = asking ? "Keep the old key" : "Change the key";
    ui.status.textContent = status || (asking ? "Now press the keys you want, for example Ctrl, Alt and K together." : quick.on && !quick.key ? "Other programs already use the keys I tried. Choose another one." : "");
    drawn(ui);
  }
  async function stop(status) { asking = false; await quick.again(); draw(status); }
  ui.switch.addEventListener("click", async () => { asking = false; const kept = await quick.turn(!quick.on); draw(kept ? "" : "This device would not save it. It lasts until Athena closes."); });
  ui.change.addEventListener("click", async () => { if (asking) return stop(); asking = true; draw(); ui.change.focus(); await quick.rest(); });
  root.addEventListener("keydown", async event => {
    if (!asking) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); return stop(); }
    if (event.key === "Tab") return;
    const key = keyOf(event); if (key === "") return;
    event.preventDefault(); event.stopPropagation();
    if (key === null) return draw("That key can't be used. Hold Ctrl or Alt, and Shift if you like, and press one more key.");
    asking = false;
    try { draw(await quick.change(key) ? `Done. ${works(keyWords(key))}` : `Another program already uses ${keyWords(key)}. Try another one.`); }
    catch (error) { await stop(String(error?.message ?? error)); }
  }, true);
  root.addEventListener("close", () => { if (asking) void stop(); });
  ui.close.addEventListener("click", () => root.close());
  ui.try?.addEventListener("click", () => { root.close(); void quick.try(); });
  return { open(status = "") { draw(status); if (!root.open) root.showModal(); }, draw };
}
