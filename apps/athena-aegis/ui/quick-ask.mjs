/**
 * ANYWHERE-1: ask her from any program with one key.
 *
 * Windows tells her when that key is pressed (src-tauri/src/quick_ask.rs) and
 * the bar opens over the other program. The question is asked here, in the main
 * window, as if it had been typed: in a chat of its own, with the same reminders,
 * lists, tools and permissions. The bar is only told what to show.
 */
import { RegExp } from "./kept-pattern.mjs";
import { readAsk, tooLong, withPicked } from "./selected.mjs";

export const QUICK_KEY = "athena.quick-ask.v1";
/** Tried in this order until one is free. The next two belong to other helpers on many PCs. */
export const FIRST_KEYS = Object.freeze(["Alt+Shift+Space", "Ctrl+Alt+Space", "Ctrl+Alt+Enter"]);
// A question within this time goes on in the same chat.
const GO_ON = 10 * 60_000, EVERY = 70;
// Said once she has changed the selected text.
const PUT = /^(?:(?:ok(?:ay)?|yes|great|perfect|good),? )?(?:please )?(?:put|paste|insert|use|replace|swap|drop) (?:it|that|this|them)(?: (?:in|there|back|over|in there|in place|in its place|(?:in|into|to) (?:my|the) [\w ]{2,30}))?[.!]?$/i;
// Words that mean the selected text and not her last answer.
const THE_TEXT = /\b(?:this|these|text\w*|selected|selection|highlighted|e-?mail|message|letter|paragraph|sentence|dies\w*|markiert\w*|est[aeo]s?|ist[oa]|cett?e|ceci|quest[aeio]|selecion\w*|seleccion\w*|selezionat\w*)\b/i;

const KEY = /^(?=Ctrl|Alt)(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?(?:Space|Enter|F\d{1,2}|[A-Z0-9])$/;
export function readQuick(raw) { return { on: raw?.on !== false, key: KEY.test(raw?.key ?? "") ? raw.key : "", used: raw?.used === true }; }
/** The keys that are down right now, as they stand on the drawn ones. None while someone only types. */
export function keysDown(event) {
  if (!event.ctrlKey && !event.altKey) return [];
  const last = event.type === "keydown" ? keyOf(event)?.split("+").pop() : "";
  return [event.ctrlKey && "Ctrl", event.altKey && "Alt", event.shiftKey && "Shift", last].filter(Boolean);
}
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
const OPEN = [new RegExp(`^(?:how (?:do|can|could) i|can i|let me|i want to) (?:ask|use|open|call|get|reach|talk to|start)(?: you| athena)?(?: a question)? ${ELSEWHERE}$`), new RegExp(`^(?:(?:what(?:'s| is)|show me|change|set|open)(?: up)? )?(?:the |your |my |a )?${KEYNAME}(?: (?:for|to) (?:you|athena|ask(?:ing)? you|open you|call you))?$`), /^(?:open |show (?:me )?)?ask from anywhere$/,
  // SELECT-1: "how do I ask about text I selected", "rewrite text in other programs".
  /^(?:how (?:do|can|could) (?:i|you)|can (?:i|you)|let me|i want (?:you )?to) .{2,50} (?:(?:the |some |my )?(?:selected|highlighted|marked) (?:text|words?|part|passage)|(?:text|words|something|what) (?:that )?i(?:'ve| have)? (?:select|highlight|mark)(?:ed)?)(?: (?:in|from) .{2,40})?$/,
  /^(?:(?:how (?:do|can|could) (?:i|you)|can i|i want (?:you )?to) )?(?:change|re-?write|re-?word|fix|correct|edit|translate|improve|ask about) (?:my |an? |the |some )?(?:text|words?|writing|e-?mails?|sentences?|paragraphs?) (?:in|from) (?:an)?(?:other|any|a different) (?:program|app|window)s?$/];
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
 * `about(chat, what)` holds the selected text for the next question, `attach(text)` a long one as a document,
 * `language()` of the menus, `quiet()` ends talk and voice, `view()` names what lies over the chat (a list), `page(url)`,
 * `woken()` the key was pressed, `look()` the owner's text size in percent and contrast, `typed()` and `clear()` its Ask bar, `focus()`, `show(chat)`, `invoke`, `listen`, `storage()`, `now()`
 */
export function createQuickAsk(host) {
  const now = () => host.now?.() ?? Date.now();
  // SELECT-1: what is selected in the other program, and where in the chat it was asked about.
  let picked = "", base = 0, pressed = false, forced = null, aiming = "";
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
    base = from = chat?.messages.length ?? 0;
    return chat;
  }
  function reset() { chat = null; from = 0; waiting = null; note = ""; refused = false; picked = ""; base = 0; }
  /** The last text she changed for them since the key was pressed. */
  function made() {
    const list = chat?.messages ?? [];
    for (let at = list.length - 1; at >= Math.max(1, base); at--) if (list[at].plain && !list[at].cut && list[at - 1].about?.change) return list[at];
    return null;
  }
  /** What a question is about: the selected text, or nothing but its own words. */
  async function aim(words, kind) {
    const asked = kind ?? readAsk(words, host.language?.() ?? "en");
    if (!asked && withPicked(words, "x") === null) return { words };
    // The quiet way found nothing. Now that "this" is meant, she copies it for them.
    if (!picked && pressed) {
      const got = await Promise.resolve(host.invoke("quick_ask_copy")).catch(() => null);
      if (got?.how === "text") picked = got.words;
      // "Make it shorter" can be about her last answer as well.
      else if (asked?.change && !chat?.messages.length) return { note: got?.how === "terminal" ? "I can't copy from this window. Copy the text and paste it here." : "I can't see any selected text. Select it, press the key again, and ask." };
    }
    if (!picked) return { words };
    // They asked something else in between, so "make it shorter" is about that answer.
    const last = chat?.messages.slice(base).findLast(m => m.role === "user");
    if (!kind && last && !last.about && !THE_TEXT.test(words)) return { words };
    const own = kind ? null : withPicked(words, picked); if (own) return { words: own };
    const text = asked?.change ? made()?.content ?? picked : picked;
    if (!asked) return { words };
    if (tooLong(text, asked.change)) return asked.change ? { note: "That is too long to change in one go. Select a shorter part." } : { words, attach: text };
    return { words, about: { text, ...asked } };
  }
  /** Her version, where the selected text is now. */
  async function put() {
    const words = made()?.content; if (!words) return;
    if (await Promise.resolve(host.invoke("quick_ask_put", { words })).catch(() => false)) { picked = ""; base = chat.messages.length; return; }
    note = "I could not put it there. It is copied, so press Ctrl + V where you want it."; sync();
  }
  async function ask(words, kind = null) {
    if (!kind && made() && PUT.test(words.trim())) return put();
    const { busy, pending } = host.state(), mine = ++turn;
    note = ""; refused = false;
    if (busy || pending) { waiting = words; forced = kind; return sync(); }
    waiting = null;
    aiming = words; const { note: why, about = null, attach = "", words: say = words } = await aim(words, kind); if (mine !== turn) return;
    aiming = ""; pressed = !!why && !!picked;
    if (why) { from = chat?.messages.length ?? 0; note = why; refused = true; return sync(); }
    if (host.state().busy || host.state().pending) { waiting = words; forced = kind; return sync(); }
    const thread = pick(); if (!thread) { waiting = words; forced = kind; return sync(); }
    if (attach) await host.attach(attach);
    host.about?.(thread, about);
    from = thread.messages.length; asked = now(); over = host.view(); spoke = false;
    const done = host.send(say);
    sync();
    await done;
    if (!host.state().pending) host.about?.(thread, null);
    if (mine !== turn) return;
    // "New chat" and "delete this chat" leave another one behind.
    if (host.current() !== chat) { chat = host.current(); from = chat?.messages.length ?? 0; }
    const after = host.state();
    if (chat && chat.messages.length <= from && !after.pending && !after.busy) { note = after.hint || "That did not go out. Try again."; refused = host.typed().trim() === words.trim(); if (refused) host.clear(); }
    asked = now(); sync();
  }

  function snapshot() {
    if (aiming) return { ...snapshotOf({ busy: true, still: host.state().still }), you: aiming, ...(host.look ? { look: host.look() } : {}) };
    const s = host.state(), mine = chat && host.current() === chat;
    if (spoke && chat) { const at = chat.messages.findLastIndex(m => m.role === "user"); if (at > from) from = at; }
    const shown = waiting === null ? chat?.messages.slice(from).filter(m => m.role === "assistant") ?? [] : [];
    const version = shown.length === 1 && !(mine && s.busy) ? made() : null, ready = !!version && version === shown[0], same = ready && version.content.trim() === chat.messages[chat.messages.indexOf(version) - 1].about.text.trim();
    const asking = waiting === null ? chat?.messages.slice(from).findLast(m => m.role === "user")?.about : null;
    const extra = { ...(picked && pressed ? { picked: picked.replace(/\s+/g, " ").trim().slice(0, 160) } : {}), ...(asking?.change || asking?.reply ? { plain: true } : {}), ...(ready && !same ? { put: true } : {}) };
    return { ...extra, ...snapshotOf({ messages: chat?.messages.slice(from) ?? [], waiting, note: note || (same ? "It came out the same as before." : spoke && !s.ear ? s.hint : ""), refused, busy: mine && s.busy, pending: mine && s.pending, draft: mine ? s.draft : "", approval: mine ? s.approval : "", ear: mine ? s.ear : "", canTalk: s.canTalk, still: s.still }), ...(host.look ? { look: host.look() } : {}) };
  }
  /** What comes next is in the main window, such as Windows' print window. */
  function front() { if (open) { open = false; void host.invoke("quick_ask_open"); } }
  /** After anything changed. It costs nothing while the bar is not in use. */
  function sync() {
    if (waiting !== null) { const { busy, pending } = host.state(); if (!busy && !pending) { const words = waiting, kind = forced; waiting = null; setTimeout(() => void ask(words, kind)); return; } }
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
      open = true; sent = ""; picked = ""; base = chat?.messages.length ?? 0; pressed = true;
      if (chat && (!host.has(chat) || now() - asked > GO_ON) && !host.state().busy) reset();
      over = host.view();
      if (!settings.used) { settings.used = true; keep(); }
      host.woken?.();
      sync();
    },
    hello() { sent = ""; sync(); },
    hidden() { open = false; if (spoke) { spoke = false; host.quiet(); } },
    selected(words) { picked = String(words ?? ""); sync(); },
    unselect() { picked = ""; base = chat?.messages.length ?? 0; pressed = false; sync(); },
    ask: words => void ask(words),
    change: words => void ask(words, { change: true }),
    about: words => void ask(words, { change: false }),
    put: () => void put(),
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
    /** Words that were spoken into the bar go out by themselves. When they are about the selected text, it goes with them. */
    spoken(words) {
      if (!open || !spoke || !picked || !pressed) return words;
      pressed = false;
      const own = withPicked(words, picked), asked = readAsk(words, host.language?.() ?? "en");
      if (!own && asked && !tooLong(picked, asked.change)) host.about?.(chat, { text: picked, ...asked });
      return own ?? words;
    },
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

/** The small window with the key in it. `lead` says how to press it, `works` what the key does. */
export function createQuickView(root, quick, { lead = "Press these keys in any program", works = key => `${key} opens the bar now.`, drawn = () => {} } = {}) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-quick]")].map(node => [node.dataset.quick, node]));
  let asking = false, down = "";
  /** The keys she listens for; while a new one is chosen, those that are held and a place for the next. */
  function keys(held = []) {
    down = held.join("+");
    const cap = (part, name) => { const key = document.createElement("kbd"); key.textContent = part === "Space" ? "Space bar" : part; if (name) key.dataset[name] = ""; return key; };
    ui.keys.replaceChildren(...asking ? [...held.map(part => cap(part, "down")), cap("…", "next")] : quick.key.split("+").filter(Boolean).map(part => cap(part)));
  }
  function feel(held) {
    if (held.join("+") === down) return;
    if (asking) return keys(held);
    // The same caps stay, so that they are seen going down and coming up.
    down = held.join("+"); quick.key.split("+").forEach((part, at) => ui.keys.children[at]?.toggleAttribute("data-down", held.includes(part)));
  }
  function draw(status = "") {
    ui.switch.setAttribute("aria-checked", String(quick.on));
    keys();
    ui.lead.textContent = !quick.on ? "The key is off" : asking || !quick.key ? "Choose your own keys" : lead;
    ui.keys.hidden = !quick.on; ui.change.hidden = !quick.on; if (ui.try) ui.try.hidden = !quick.on || asking || !quick.key;
    if (ui.more) ui.more.hidden = !quick.on || asking || !quick.key;
    ui.change.textContent = asking ? "Keep the old key" : "Change the key";
    ui.status.textContent = status || (asking ? "Now press the keys you want, for example Ctrl, Alt and K together." : quick.on && !quick.key ? "Other programs already use the keys I tried. Choose another one." : "");
    drawn(ui);
  }
  async function stop(status) { asking = false; await quick.again(); draw(status); }
  ui.switch.addEventListener("click", async () => { asking = false; const kept = await quick.turn(!quick.on); draw(kept ? "" : "This device would not save it. It lasts until Athena closes."); });
  ui.change.addEventListener("click", async () => { if (asking) return stop(); asking = true; draw(); ui.change.focus(); await quick.rest().catch(() => {}); });
  root.addEventListener("keyup", event => feel(keysDown(event)), true);
  // The bar takes the keyboard before a key comes up again here.
  globalThis.addEventListener?.("blur", () => feel([]));
  root.addEventListener("keydown", async event => {
    feel(keysDown(event));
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
  root.addEventListener("close", () => { if (asking) void stop(); else feel([]); });
  ui.close.addEventListener("click", () => root.close());
  ui.try?.addEventListener("click", () => { root.close(); void quick.try(); });
  return { open(status = "") { draw(status); if (!root.open) root.showModal(); }, draw };
}
