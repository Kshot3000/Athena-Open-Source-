/**
 * DICTATE-1: speak into any program on Windows, and she types it.
 *
 * Windows tells Athena when her key is pressed (src-tauri/src/dictate.rs). This
 * half runs in the main window, minimized too: it listens, has the words worked
 * out by the speech model on this PC, and hands them over to be typed where the
 * owner's cursor is. The sound is never kept. The words of the last dictation
 * stay in memory until the next one, so that they can be copied if the other
 * program did not take them.
 */
import { RegExp } from "./kept-pattern.mjs";
import { joined, written } from "./dictate-text.mjs";
import { keyWords, readQuick } from "./quick-ask.mjs";
import { plainTrouble } from "./trouble.mjs";

export const DICTATE_KEY = "athena.dictate.v1";
/** In this order; the first one no other program has is hers. */
export const FIRST_DICTATE_KEYS = ["Alt+Shift+D", "Ctrl+Alt+D", "Ctrl+Alt+Shift+D"];

const tidy = text => String(text ?? "").trim().toLowerCase().replace(/[’]/g, "'").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey |ok(?:ay)? )?athena,? )?(?:(?:can|could|would) you )?(?:please )?/, "").replace(/ please$/, "");
const WHERE = "(?:in|into|to|inside|from) (?:(?:any|every|other|another|all|my other) (?:program|app|application|window|place)s?|anywhere|(?:microsoft |ms )?(?:word|outlook|excel|notepad|teams|chrome|edge|firefox|gmail|google docs|docs|slack|discord|whatsapp)|(?:an? |my )?(?:e-?mails?|browsers?|documents?|forms?))";
const OPEN = [
  new RegExp(`^(?:how (?:do|can|could) i|can i|let me|i want to|help me) (?:dictate|speak|talk|type (?:with|by|using) (?:my )?voice|voice type|use (?:my )?voice)(?: (?:text|words|something|an? (?:email|letter|text)))?(?: ${WHERE})$`),
  /^(?:how (?:do|does) (?:i |the )?(?:dictate|dictation|voice typing)(?: work)?|how (?:do|can) i dictate|(?:can|could) i dictate(?: to you)?|what(?:'s| is) the (?:dictation|dictate) (?:key|hot ?key|shortcut)|(?:open |show (?:me )?)?(?:dictation|dictate anywhere|voice typing)(?: settings)?|(?:change|set) the (?:dictation|dictate) (?:key|hot ?key|shortcut))$/,
  // Any other way of asking how it is done: "is there voice typing in here", "how can I talk instead of typing".
  /^(?:how (?:do|does|can|could|would|to)|can i|could i|is there|where(?:'s| is| do i)|what(?:'s| is)|i(?: want|'d like| need) to)\b.*\b(?:dictate(?! a (?:letter|note|email) to (?!you))|dictation|voice typing|speech to text|(?:talk|speak)(?:ing)? instead of typ\w+|type (?:with|by|using) (?:my )?(?:voice|speaking|talking))\b/,
  new RegExp(`^type what i say(?: ${WHERE})?$`), /^(?:can )?you type (?:what i say|for me)(?: (?:in|into) .{2,30})?$/,
];
const FLIP = /^(?:turn|switch) (?:(on|off) (?:the )?(?:dictation|voice typing)(?: key| hot ?key| shortcut)?|(?:the )?(?:dictation|voice typing)(?: key| hot ?key| shortcut)? (on|off))$/;
/** "How do I dictate in Word?", "turn off dictation". */
export function parseDictateRequest(content) {
  const text = tidy(content); if (!text || text.length > 90) return null;
  const flip = FLIP.exec(text); if (flip) return { do: (flip[1] ?? flip[2]) === "on" ? "on" : "off" };
  return OPEN.some(ask => ask.test(text)) ? { do: "open" } : null;
}

const PLAIN = { text: 100, contrast: false };
const SHOWN_MS = 5000, BACK_MS = 400, WAIT_MS = 120_000, LEVEL_MS = 90;

/**
 * @param {object} host `invoke`, `listen`, `storage()`, `now()`, `ear(on)` makes
 * a microphone (voice-capture.mjs), `warm()` loads the speech model, `hear(audio)`
 * gives words, `tongue(words)` the language they are in, `busy()` says why the microphone can't be had or "", `begin()`
 * quiets her, `end()` after it, `look()` the owner's text size in percent and contrast, `focus()` puts
 * the cursor in the Ask bar when nothing else in her own window has it
 */
export function createDictation(host) {
  const now = () => host.now?.() ?? Date.now(), wait = ms => new Promise(done => setTimeout(done, ms));
  let settings = read(), key = "", failed = false, on = false, turn = 0, held = false, line = null, sending = Promise.resolve();
  // What was written in this dictation, stretch by stretch, and what is still to come.
  let pieces = [], jobs = Promise.resolve(), last = "", hiding = 0;

  function read() { try { return readQuick(JSON.parse(host.storage()?.getItem(DICTATE_KEY) ?? "null")); } catch { return readQuick(null); } }
  function keep() { try { host.storage()?.setItem(DICTATE_KEY, JSON.stringify(settings)); return true; } catch { return false; } }
  async function hold(keys = settings.key ? [settings.key, ...FIRST_DICTATE_KEYS] : FIRST_DICTATE_KEYS) {
    try { key = await host.invoke("dictate_keys", { keys: settings.on ? [...new Set(keys)] : [], ready: settings.used }) ?? ""; }
    catch (error) { key = ""; throw error; }
    finally { failed = settings.on && !key; }
    return key;
  }

  /** One after the other: a late "listening" must not come after "done". */
  function show(state) {
    line = state; clearTimeout(hiding);
    const { text: size, contrast } = { ...PLAIN, ...host.look?.() };
    sending = sending.then(() => host.invoke("dictate_line", { state: { ...state, size, contrast }, zoom: size / 100 })).catch(() => {});
  }
  function hide(after = 0) { clearTimeout(hiding); const mine = turn; hiding = setTimeout(() => { if (mine === turn && !on) { line = null; sending = sending.then(() => host.invoke("dictate_line", { state: null, zoom: 1 })).catch(() => {}); } }, after); }
  const listening = () => ({ phase: "listen", text: held ? "Speak, then let go." : `Speak. Press ${keyWords(key)} when you are done.`, level: 0 });

  const ear = host.ear({
    speech() {},
    phrase(audio) { if (on) take(audio); },
    timeout() { if (on) void stop(); },
    failed(message) { if (on) fail(message); },
  });
  /** Works out one stretch and types it, after those before it. */
  function take(audio) {
    const mine = turn;
    jobs = jobs.then(async () => {
      if (mine !== turn) return;
      const heard = await host.hear(audio); if (mine !== turn) return;
      const { text: words, back } = written(heard, all(), host.tongue?.(heard));
      if (back) await takeBack(mine);
      const text = back ? joined(words, all()) : words;
      if (text && mine === turn) await type(text, mine);
    }).catch(error => { if (mine === turn) fail(plainTrouble(error)); });
  }
  async function takeBack(mine) {
    const piece = pieces.at(-1); if (!piece) return;
    if (await host.invoke("dictate_back", { count: [...piece.text].length })) { pieces.pop(); last = all(); }
    else if (mine === turn && on) show({ ...listening(), text: "You have moved since, so I left it there." });
  }
  const all = () => pieces.map(piece => piece.text).join("");
  async function type(text, mine) {
    const letters = [...text], since = now(); let at = 0, told = false;
    last = all() + text;
    while (at < letters.length && mine === turn) {
      const { how, count } = await host.invoke("dictate_type", { words: letters.slice(at).join("") }); at += count;
      if (how === "typed") break;
      if (how === "gone") return fail("That window was closed. Your words are under Dictate anywhere.");
      if (now() - since > WAIT_MS) return fail("I stopped waiting. Your words are under Dictate anywhere.");
      if (!told) { told = true; show({ phase: "wait", text: how === "keys" ? "Let go of the keys, and I write it." : "Go back to your window, and I write the rest." }); }
      await wait(BACK_MS);
    }
    if (mine !== turn) return;
    pieces.push({ text });
    if (told && on) show(listening());
  }

  function fail(message) {
    turn++; on = false; ear.close(); host.end();
    show({ phase: "note", text: message }); void host.invoke("dictate_done").catch(() => {}); hide(SHOWN_MS);
  }
  async function start({ locked = false, own = false } = {}) {
    turn++; clearTimeout(hiding); pieces = []; held = false;
    const mine = turn, why = locked ? "This program runs as administrator. Windows won't let me type there." : host.busy(); if (why) return fail(why);
    on = true; last = "";
    if (own) host.focus();
    if (!settings.used) { settings.used = true; keep(); }
    host.begin(); show({ phase: "start", text: "One moment…" });
    void host.warm();
    await ear.open("write"); if (mine !== turn) return;
    if (ear.active) { if (held) ear.whole(); show(listening()); meter(mine); }
  }
  /** The ring round the orb follows the voice, so the owner sees that she hears. */
  function meter(mine) {
    if (mine !== turn || !on) return;
    if (line?.phase === "listen") { const level = Math.min(1, Math.round(ear.level * 60) / 10); if (level !== line.level) show({ ...line, level }); }
    setTimeout(() => meter(mine), LEVEL_MS);
  }
  async function stop() {
    if (!on || !ear.active && line?.phase === "write") return;
    const mine = turn, audio = ear.finish();
    if (audio) take(audio);
    if (line?.phase !== "wait") show({ phase: "write", text: "Writing…" });
    await jobs; if (mine !== turn) return;
    on = false; turn++; host.end();
    void host.invoke("dictate_done").catch(() => {});
    if (pieces.length) hide(); else { show({ phase: "note", text: "I heard no words. Nothing was written." }); hide(SHOWN_MS / 2); }
  }
  function drop() { if (!on) return; turn++; on = false; ear.close(); host.end(); void host.invoke("dictate_done").catch(() => {}); hide(); }

  const did = {
    start: note => void start(note),
    held() { if (on) { held = true; ear.whole(); if (line?.phase === "listen") show(listening()); } },
    release() { if (on && held) void stop(); },
    stop() { void stop(); },
    drop,
  };
  return {
    get key() { return key; }, get on() { return settings.on; }, get failed() { return failed; }, get listening() { return on; }, get used() { return settings.used; }, get last() { return last; },
    async start() { await host.listen("dictate", ({ payload }) => did[payload?.do]?.(payload)); await hold().catch(() => {}); },
    async turn(yes) { settings.on = yes; const kept = keep(); if (!yes) drop(); await hold().catch(() => {}); return kept; },
    rest: () => host.invoke("dictate_keys", { keys: [], ready: false }),
    again: () => hold().catch(() => ""),
    async change(wish) {
      const old = settings.key || key, got = await hold([wish, ...(old ? [old] : []), ...FIRST_DICTATE_KEYS]);
      if (got === wish) { settings.key = wish; keep(); return true; }
      return false;
    },
    drop,
  };
}
