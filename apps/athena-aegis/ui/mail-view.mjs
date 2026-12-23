/**
 * MAIL-1: the owner's email. Letters on the left, one open on the right as
 * plain words, and the card every letter waits on before it is sent. The
 * Send button on that card is the only place that calls `send`.
 */
import { LOCALE } from "./language.mjs";
import { LIMITS, answerSubject, answerTo, draftPrompt, falseName, ownWords, peopleNamed, readAddresses, readDraft, readSummary, sumPrompt, whenWords, whoWords } from "./mail-source.mjs";

const SERVICES = Object.freeze([
  { id: "gmail", name: "Gmail", steps: ["Turn on 2-Step Verification for your Google account, if it is off.", "Open myaccount.google.com/apppasswords and make one named Athena.", "Paste the 16 letters here. Your normal password will not work."] },
  { id: "icloud", name: "iCloud", steps: ["Open account.apple.com and sign in.", "Open “App-Specific Passwords” and make one named Athena.", "Paste it here."] },
  { id: "yahoo", name: "Yahoo or AOL", steps: ["Open the Security page of your account.", "Make an app password named Athena, and paste it here."] },
  { id: "fastmail", name: "Fastmail", steps: ["In Fastmail, open Settings, then Privacy & Security.", "Make an app password that may use mail, and paste it here."] },
  { id: "other", name: "Another service", servers: true, steps: ["Your mail service lists two servers in its help: IMAP for reading and SMTP for sending.", "Use an app password if it offers one."] },
]);

export function createMailView(root, host) {
  const document = root.ownerDocument, now = () => host.now();
  const ui = Object.fromEntries([...root.querySelectorAll("[data-mail]")].map(node => [node.dataset.mail, node]));
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // Somebody's own words: the page translation leaves them alone.
  const own = node => { node.translate = false; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const field = (label, node, note) => { const box = make("label", "sites-field"); box.append(make("span", "", label), node); if (note) box.append(make("small", "", note)); return box; };
  const input = (type, value, more = {}) => Object.assign(make("input"), { type, value, autocomplete: "off", ...more });
  let accounts = [], account = null, heads = [], find = {}, more = false, open = null, reading = 0, listing = 0, busy = false, draft = null, waiting = false, kept = null, first = null, sums = new Map();
  const key = head => `${account?.id}|${head.folder}|${head.uid}`;
  function say(text, tone = "") { ui.status.textContent = text; ui.status.dataset.tone = tone; }
  const wrong = error => say(String(error?.message ?? error), "error");

  // ── The list ────────────────────────────────────────────────
  async function load() { accounts = host.native() ? await host.call("accounts") : []; account = accounts.find(a => a.id === account?.id) ?? accounts[0] ?? null; return accounts; }
  /** Ask the server for letters. Resolves to them, newest first. */
  async function fetch(asked = {}, skip = 0) {
    if (!account) return { heads: [], unread: 0, more: false };
    return host.call("list", { account: account.id, find: { from: "", words: "", unread: false, since: "", ...asked }, skip });
  }
  async function refresh(asked = find, skip = 0) {
    const mine = ++listing; find = asked; say(skip ? "" : "Asking for your letters.");
    try { const got = await fetch(asked, skip); if (mine !== listing) return; heads = skip ? [...heads, ...got.heads] : got.heads; more = got.more; say(heads.length ? `${got.unread ? `${got.unread} unread` : "Nothing unread"}` : ""); render(); } catch (error) { if (mine === listing) { heads = skip ? heads : []; render(); wrong(error); } }
  }
  function render() {
    root.dataset.linked = String(!!account); ui.search.hidden = ui.write.hidden = !account; ui.write.textContent = kept ? "Your draft" : "Write";
    ui.accounts.replaceChildren(...accounts.length > 1 ? accounts.map(a => { const pick = button(a.address, () => { account = a; heads = []; close(); render(); void refresh({}); }, "mail-pick"); pick.setAttribute("aria-pressed", String(a === account)); return pick; }) : []);
    ui.letters.replaceChildren(...heads.map(head => {
      const row = make("li"), pick = button("", () => void show(head), "mail-row"), top = make("span", "mail-top"); pick.dataset.unread = String(head.unread); pick.setAttribute("aria-current", String(!!open && open.uid === head.uid && open.folder === head.folder));
      top.append(own(make("strong", "", whoWords(head.from[0]))), make("time", "", whenWords(head.when, now()))); pick.append(top, head.subject ? own(make("span", "mail-subject", head.subject)) : make("span", "mail-subject", "No subject")); if (sums.has(key(head))) pick.append(own(make("span", "mail-sum", sums.get(key(head))))); if (head.unread) pick.append(make("span", "sr-only", "Unread")); row.append(pick); return row;
    }));
    ui.more.hidden = !more; ui.none.hidden = !account || heads.length > 0; ui.none.textContent = find.from || find.words ? "No letter fits that." : "No letters here.";
  }

  // ── One letter ──────────────────────────────────────────────
  function sheet(...nodes) { ui.sheet.replaceChildren(...nodes); ui.sheet.scrollTop = 0; root.dataset.sheet = "true"; }
  function close() { const was = waiting; if (draft) keepDraft(); open = null; draft = null; waiting = false; delete root.dataset.sheet; ui.sheet.replaceChildren(make("p", "mail-quiet", account ? "Pick a letter to read it here." : "")); render(); if (was) host.answered(null); }
  const back = () => { const node = button("‹ Letters", close, "mail-back"); return node; };
  /** Fetch one letter. It stays unread unless the owner opened it here. */
  const letterOf = head => host.call("read", { account: account.id, folder: head.folder, uid: head.uid });
  async function show(head) {
    const mine = ++reading; if (draft) keepDraft(); draft = null; open = { ...head }; render(); sheet(back(), make("p", "mail-quiet", "Opening the letter."));
    try {
      const letter = await letterOf(head); if (mine !== reading) return; open = letter; paint(letter, head); ui.sheet.focus({ preventScroll: true });
      if (head.unread) { await host.call("mark", { account: account.id, folder: head.folder, uid: head.uid, seen: true }); head.unread = false; render(); }
    } catch (error) { if (mine === reading) { if (open?.text === undefined) sheet(back(), make("p", "mail-quiet", "This letter did not open.")); wrong(error); } }
  }
  const everyone = list => list.map(p => p.name ? `${p.name} (${p.address})` : p.address).join(", ");
  function paint(letter, head) {
    const page = make("article", "mail-letter"), from = letter.from[0], first = make("header"), sum = make("p", "mail-said"), to = answerTo(letter), tools = make("div", "pulse-actions");
    first.append(letter.subject ? own(make("h3", "", letter.subject)) : make("h3", "", "No subject"), from ? own(make("p", "mail-from", from.name || from.address)) : make("p", "mail-from", "Unknown sender")); if (from?.name) first.append(make("small", "", from.address));
    first.append(make("small", "", `${new Date(letter.when * 1000).toLocaleString(LOCALE, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })} · to ${everyone([...letter.to, ...letter.cc]) || "you"}`));
    for (const warning of [from && falseName(from) ? `The name shown is an address, but this letter came from ${from.address}.` : "", to.odd]) if (warning) first.append(make("p", "mail-warn", warning));
    sum.hidden = !sums.has(key(head)); sum.textContent = sums.get(key(head)) ?? ""; sum.translate = sum.hidden; sum.setAttribute("role", "status");
    const summing = button("Sum it up", async () => { summing.disabled = true; sum.hidden = false; sum.dataset.busy = "true"; sum.translate = true; sum.textContent = "She is reading it."; try { const said = await sumUp(letter, head); own(sum).textContent = said; render(); } catch (error) { sum.textContent = String(error?.message ?? error); } delete sum.dataset.busy; summing.disabled = false; });
    tools.append(button("Reply", () => reply(letter), "jobs-main"), summing, button("Mark unread", async () => { try { await host.call("mark", { account: account.id, folder: head.folder, uid: head.uid, seen: false }); head.unread = true; close(); } catch (error) { wrong(error); } }));
    const text = letter.text ? own(make("div", "mail-words", letter.text)) : make("div", "mail-words", "This letter has no words in it.");
    page.append(first, sum, text); if (letter.files.length) page.append(make("p", "mail-files", `${letter.files.length === 1 ? "One file came" : `${letter.files.length} files came`} with it: ${letter.files.join(", ")}. Open ${letter.files.length === 1 ? "it" : "them"} in your mail app.`)); if (letter.cut) page.append(make("p", "mail-files", "This letter is longer than what is shown here."));
    sheet(back(), page, tools);
  }
  async function ask(prompt, still = () => true) { for (;;) { if (!still()) throw new Error("Stopped."); if (!host.modelReady()) throw new Error("Her brain is not loaded yet. Load it first."); const reply = await host.ask(prompt); if (reply !== null) return reply; await host.wait(700); } }
  async function sumUp(letter, head) { const said = readSummary(await ask(sumPrompt(letter))); if (!said) throw new Error("She could not sum that up."); sums.set(key(head), said); return said; }

  // ── Writing ─────────────────────────────────────────────────
  function keepDraft() { if (draft?.live()) kept = draft.values(); }
  const me = () => (account?.name ?? "").trim();
  function reply(letter, brief = "", fromChat = false) { const to = answerTo(letter); card({ to: to.to, subject: answerSubject(letter.subject), text: "", answers: letter.id, thread: letter.thread, note: to.odd, letter, brief }, fromChat); }
  /**
   * The card: what stands in its fields is what will be sent, word for word.
   * She fills it from the owner's own brief and waits.
   */
  function card(start, fromChat = false) {
    if (draft) keepDraft(); if (waiting) { waiting = false; host.answered(null); } waiting = fromChat; const form = make("form", "mail-card"), values = { to: "", cc: "", subject: "", text: "", answers: "", thread: [], ...start }; kept = null;
    const to = input("text", values.to, { maxLength: 1000, spellcheck: false, inputMode: "email" }), cc = input("text", values.cc, { maxLength: 1000, spellcheck: false, inputMode: "email" }), subject = input("text", values.subject, { maxLength: LIMITS.subject }), text = Object.assign(make("textarea"), { value: values.text, maxLength: LIMITS.body, rows: 9 });
    const problem = make("p", "jobs-problem"), brief = input("text", values.brief ?? "", { maxLength: LIMITS.words, placeholder: "Tell her what to say" }), write = button("Write it for me", () => void compose()), help = make("div", "mail-brief"), send = make("button", "jobs-main", "Send"), actions = make("div", "pulse-actions"), people = make("div", "mail-people"); problem.setAttribute("role", "alert"); send.type = "submit"; brief.setAttribute("aria-label", "What should the letter say?"); people.hidden = true;
    let sure = "", dead = false, turn = 0;
    const said = () => ({ to: to.value, cc: cc.value, subject: subject.value, text: text.value, answers: values.answers, thread: values.thread, note: values.note, letter: values.letter, brief: brief.value });
    const mine = { live: () => !dead && !!(text.value.trim() || subject.value.trim() && !values.answers), values: said }; draft = mine;
    async function compose() {
      const wanted = brief.value.trim(); if (!wanted) { brief.focus(); return; } const at = ++turn; write.disabled = true; text.dataset.busy = "true"; problem.textContent = ""; say("She is writing it.");
      try { const made = readDraft(await ask(draftPrompt({ to: values.who || (values.letter ? values.letter.from[0]?.name : "") || to.value, brief: wanted, me: me(), letter: values.letter ?? null }), () => !dead && at === turn && draft === mine), subject.value); if (dead || at !== turn) return; text.value = made.text; if (!values.answers) subject.value = made.subject; say("Read it, change what you like, then press Send."); } catch (error) { if (!dead && draft === mine) { problem.textContent = String(error?.message ?? error); say(""); } }
      write.disabled = false; delete text.dataset.busy;
    }
    brief.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); void compose(); } }); for (const node of [to, cc, subject, text]) node.addEventListener("input", () => { sure = ""; send.textContent = "Send"; problem.textContent = ""; });
    function choose(list, name) { people.hidden = false; people.replaceChildren(make("p", "", list.length ? `Which ${name}?` : `I found no address for “${name}” in your letters. Type it above.`), ...list.slice(0, 6).map(p => button(`${p.name ? `${p.name}, ` : ""}${p.address}`, () => { to.value = p.address; values.who = p.name; people.hidden = true; }))); }
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy) return; const a = readAddresses(to.value), b = readAddresses(cc.value), bad = [...a.bad, ...b.bad];
      if (bad.length) { problem.textContent = `“${bad[0]}” is not an email address.`; return; } if (!a.good.length) { problem.textContent = "Who should get it? Type an email address."; to.focus(); return; } if (!text.value.trim()) { problem.textContent = "The letter is empty."; text.focus(); return; }
      // Numbers and passwords are easy to send by accident: one more press.
      if (host.secret(`${subject.value}\n${text.value}`) && sure !== text.value) { sure = text.value; send.textContent = "Send anyway"; problem.textContent = "This looks like it holds a card number, a password or another secret. Email is not a safe place for those."; return; }
      busy = true; send.disabled = true; problem.textContent = ""; say("Sending.");
      try { const note = await host.call("send", { account: account.id, letter: { to: a.good, cc: b.good, subject: subject.value, text: text.value, answers: values.answers, thread: values.thread } }); const done = `Sent to ${[...a.good, ...b.good].join(", ")}.${note ? ` ${note}` : ""}`; dead = true; const told = waiting; waiting = false; draft = null; kept = null; close(); say(done); if (told) host.answered(done); }
      catch (error) { send.disabled = false; say(""); problem.textContent = String(error?.message ?? error); } finally { busy = false; }
    });
    help.append(brief, write); const from = make("p", "mail-as", `From ${account.address}`); actions.append(send, button("Not now", close));
    const more = make("details", "mail-cc"); more.open = !!values.cc; more.append(make("summary", "", "Add a copy to someone"), field("Copy to", cc));
    form.append(make("h3", "", values.answers ? "Send this answer?" : "Send this?"), from); if (values.note) form.append(make("p", "mail-warn", values.note)); form.append(field("To", to), people, more, field("Subject", subject), help, field("Letter", text), problem, actions);
    open = null; sheet(back(), form); render(); say(""); if (values.choices) choose(values.choices, values.wanted); if (values.brief && !values.text) void compose(); else (to.value ? text : to).focus();
  }

  // ── Accounts ────────────────────────────────────────────────
  function linking(service = null) {
    if (draft) keepDraft(); draft = null; open = null; const box = make("section", "mail-letter"); let sure = "";
    if (!host.native()) { sheet(back(), make("p", "mail-quiet", "Linking your email needs the installed Athena app.")); render(); return; }
    if (service) {
      const form = make("form", "cal-form"), steps = make("ol", "cal-steps"), problem = make("p", "jobs-problem"), send = make("button", "jobs-main", "Link it"), actions = make("div", "pulse-actions"); problem.setAttribute("role", "alert"); send.type = "submit"; for (const step of service.steps) steps.append(make("li", "", step));
      const address = input("text", "", { maxLength: 254, required: true, inputMode: "email", spellcheck: false }), name = input("text", host.ownerName(), { maxLength: 80 }), password = input("password", "", { maxLength: 500, required: true, autocomplete: "new-password" }), read = input("text", "", { maxLength: 200, required: !!service.servers, placeholder: "imap.example.org", spellcheck: false }), send1 = input("text", "", { maxLength: 200, required: !!service.servers, placeholder: "smtp.example.org", spellcheck: false });
      form.append(field("Your email address", address), field("App password", password), field("Your name, as others see it", name)); if (service.servers) form.append(field("Server for reading (IMAP)", read), field("Server for sending (SMTP)", send1)); actions.append(send, button("Back", () => linking())); form.append(problem, actions);
      form.addEventListener("submit", async event => { event.preventDefault(); send.disabled = true; problem.textContent = ""; say("Trying it."); try { const made = await host.call("link", { name: name.value.trim(), address: address.value.trim(), password: password.value, read: read.value.trim(), send: send1.value.trim() }); password.value = ""; await load(); account = accounts.find(a => a.id === made.id) ?? account; close(); await refresh({}); if (first) { const start = first; first = null; card(start); } } catch (error) { send.disabled = false; say(""); problem.textContent = String(error?.message ?? error); } });
      box.append(make("h3", "", `Link ${service.name}`), steps, form, make("p", "pulse-note", "The password is kept on this device only. The chat and her model never see it.")); sheet(back(), box); render(); address.focus(); return;
    }
    box.append(make("h3", "", accounts.length ? "Linked email" : "Link your email"));
    for (const a of accounts) { const row = make("div", "cal-link"), words = make("div"); words.append(make("strong", "", a.address)); const off = button("Unlink", async () => { if (sure !== a.id) { sure = a.id; off.textContent = "Yes, unlink"; return; } try { await host.call("unlink", { id: a.id }); heads = []; sums = new Map(); await load(); linking(); say(`${a.address} is no longer linked. Nothing in it was changed.`); if (account) void refresh({}); } catch (error) { wrong(error); } }); row.append(words, off); box.append(row); }
    box.append(make("p", "", accounts.length ? "Link another one:" : "She can read your letters to you, sum them up and write answers. Nothing is sent until you press Send. Which one is it?")); const grid = make("div", "cal-services"); for (const each of SERVICES) grid.append(button(each.name, () => linking(each))); box.append(grid, make("p", "pulse-note", "Outlook.com and Hotmail can't be linked yet: Microsoft lets in only apps registered with them. Letters go only between this device and your mail service, and her model reads them on this device.")); sheet(back(), box); render();
  }

  ui.search.addEventListener("submit", event => { event.preventDefault(); const words = ui.words.value.trim(); void refresh(words ? { words } : {}); });
  ui.words.addEventListener("input", () => { if (!ui.words.value && (find.words || find.from)) void refresh({}); });
  ui.more.addEventListener("click", () => void refresh(find, heads.length)); ui.write.addEventListener("click", () => card(kept ?? {})); ui.link.addEventListener("click", () => linking()); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("cancel", event => { if (root.dataset.sheet) { event.preventDefault(); close(); } });
  root.addEventListener("close", () => { ++reading; ++listing; first = null; if (draft) keepDraft(); const was = waiting; draft = null; waiting = false; if (was) host.answered(null); delete root.dataset.sheet; ui.sheet.replaceChildren(); });

  async function begin() { if (!root.open) root.showModal(); ui.title.focus({ preventScroll: true }); await load(); render(); }
  return {
    load, fetch, letterOf, sumUp, get isOpen() { return root.open; }, get account() { return account; },
    async open() { try { await begin(); if (account) { close(); await refresh({}); } else linking(); } catch (error) { wrong(error); } },
    /** Show what a chat answer was about. */
    async find(asked) { try { await begin(); close(); ui.words.value = asked.words ?? asked.from ?? ""; await refresh(asked); } catch (error) { wrong(error); } },
    /** A letter asked for in the chat, waiting on its card. */
    async write({ to, brief }) { await begin(); let choices = null, who = ""; const start = { brief }; if (to) { const found = peopleNamed(to, (await fetch({ from: to }).catch(() => ({ heads: [] }))).heads.flatMap(h => h.from)); if (found.length === 1) { start.to = found[0].address; who = found[0].name; } else choices = found; } card({ ...start, who, choices, wanted: to }, true); void refresh({}); },
    /** Something she wrote in the chat, as a letter to look over. With no email linked it waits until one is. */
    async letter({ subject, text }) {
      try {
        const start = { subject: subject.slice(0, LIMITS.subject), text: text.slice(0, LIMITS.body) }; await begin(); if (!account) { linking(); first = start; say("Link your email once, and your letter opens here."); return; }
        const older = kept; card(start);
        // A draft the owner wrote is worth more than a copy of an answer that still stands in the chat.
        if (older) { const mine = draft, live = mine.live; mine.live = () => live() && mine.values().text !== start.text; kept = older; render(); }
        void refresh({});
      } catch (error) { wrong(error); }
    },
    async reply(head, brief) { await begin(); const letter = await letterOf(head); reply(letter, brief, true); void refresh({}); },
    forget() { heads = []; sums = new Map(); kept = first = null; },
  };
}
