/**
 * MAIL-1: the owner's email. Letters on the left, one open on the right as
 * plain words, and the card every letter waits on before it is sent. The
 * Send button on that card is the only place that calls `send`.
 */
import { ghostLines } from "./ghost-lines.mjs";
import { lossWords } from "./now-reach.mjs";
import { LOCALE, inLanguage } from "./language.mjs";
import { LIMITS, answerSubject, answerTo, dayWords, draftPrompt, falseName, isAddress, noAnswer, ownWords, peopleNamed, readAddresses, readDraft, readSummary, signOf, sumPrompt, whenWords, whoWords } from "./mail-source.mjs";
import { everyName } from "./mail-talk.mjs";
import { startPage } from "./start-page.mjs";
import { plainTrouble } from "./trouble.mjs";

const SERVICES = Object.freeze([
  { id: "gmail", line: "With an app password from Google", name: "Gmail", steps: ["Turn on 2-Step Verification for your Google account, if it is off.", "Open myaccount.google.com/apppasswords and make one named Athena.", "Paste the 16 letters here. Your normal password will not work."] },
  { id: "icloud", line: "With an app password from Apple", name: "iCloud", steps: ["Open account.apple.com and sign in.", "Open “App-Specific Passwords” and make one named Athena.", "Paste it here."] },
  { id: "yahoo", line: "With an app password from Yahoo or AOL", name: "Yahoo or AOL", steps: ["Open the Security page of your account.", "Make an app password named Athena, and paste it here."] },
  { id: "fastmail", line: "With an app password from Fastmail", name: "Fastmail", steps: ["In Fastmail, open Settings, then Privacy & Security.", "Make an app password that may use mail, and paste it here."] },
  { id: "other", line: "Any service with IMAP and SMTP", name: "Another service", servers: true, steps: ["Your mail service lists two servers in its help: IMAP for reading and SMTP for sending.", "Use an app password if it offers one."] },
]);

/** Answers she can write from one press, from words the owner would say. She does not see the letter then (docs/EMAIL.md). */
const ANSWERS = Object.freeze([["Say yes", "Yes, gladly."], ["Say no kindly", "No, I am sorry, that does not work for me."], ["Say thank you", "Thank you very much, I am really glad about it."], ["Ask for more time", "I need a little more time and will write again soon."]]);
/** How many letters she sums up for one press. */
const AT_ONCE = 8;

export function createMailView(root, host) {
  const document = root.ownerDocument, now = () => host.now();
  const ui = Object.fromEntries([...root.querySelectorAll("[data-mail]")].map(node => [node.dataset.mail, node]));
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // Somebody's own words: the page translation leaves them alone.
  const own = node => { node.translate = false; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const field = (label, node, note) => { const box = make("label", "sites-field"); box.append(make("span", "", label), node); if (note) box.append(make("small", "", note)); return box; };
  const input = (type, value, more = {}) => Object.assign(make("input"), { type, value, autocomplete: "off", ...more });
  let accounts = [], account = null, heads = [], find = {}, more = false, open = null, reading = 0, listing = 0, busy = false, draft = null, waiting = false, kept = null, first = null, sums = new Map(), count = 0, digest = 0, doing = "", talking = false;
  const key = head => `${account?.id}|${head.folder}|${head.uid}`;
  function say(text, tone = "") { ui.status.textContent = text; ui.status.dataset.tone = tone; }
  const tally = () => say(heads.length ? count ? `${count} unread` : "Nothing unread" : "");
  const wrong = error => say(lossWords(error), "error");

  /** A round sign with the first letter of who wrote. */
  const sign = person => { const { letter, color } = signOf(person), node = own(make("i", "mail-sign", letter)); node.dataset.color = String(color); node.setAttribute("aria-hidden", "true"); return node; };

  // ── The list ────────────────────────────────────────────────
  async function load() { accounts = host.native() ? await host.call("accounts") : []; account = accounts.find(a => a.id === account?.id) ?? accounts[0] ?? null; return accounts; }
  /** Ask the server for letters. Resolves to them, newest first. */
  async function fetch(asked = {}, skip = 0) {
    if (!account) return { heads: [], unread: 0, more: false };
    return host.call("list", { account: account.id, find: { from: "", words: "", unread: false, since: "", ...asked }, skip });
  }
  async function refresh(asked = find, skip = 0) {
    const mine = ++listing; find = asked; say(skip ? "" : "Asking for your letters.");
    try { const got = await fetch(asked, skip); if (mine !== listing) return; heads = skip ? [...heads, ...got.heads] : got.heads; more = got.more; count = got.unread; tally(); render(); } catch (error) { if (mine === listing) { heads = skip ? heads : []; render(); wrong(error); } }
  }
  function render() {
    root.dataset.linked = String(!!account); ui.search.hidden = ui.write.hidden = !account; ui.write.textContent = kept ? "Your draft" : "Write";
    ui.accounts.replaceChildren(...accounts.length > 1 ? accounts.map(a => { const pick = button(a.address, () => { account = a; heads = []; close(); render(); void refresh({}); }, "mail-pick"); pick.setAttribute("aria-pressed", String(a === account)); return pick; }) : []);
    ui.all.setAttribute("aria-pressed", String(!find.unread)); ui.unread.setAttribute("aria-pressed", String(!!find.unread)); let day = "";
    ui.letters.replaceChildren(...heads.flatMap(head => {
      const row = make("li"), pick = button("", () => void show(head), "mail-row"), words = make("span", "mail-who"), top = make("span", "mail-top"), on = dayWords(head.when, now()), before = []; pick.dataset.unread = String(head.unread); pick.setAttribute("aria-current", String(!!open && open.uid === head.uid && open.folder === head.folder));
      if (on !== day) { day = on; before.push(make("li", "mail-day", on)); }
      top.append(own(make("strong", "", whoWords(head.from[0]))), make("time", "", whenWords(head.when, now()))); words.append(top, head.subject ? own(make("span", "mail-subject", head.subject)) : make("span", "mail-subject", "No subject")); if (sums.has(key(head))) words.append(own(make("span", "mail-sum", sums.get(key(head))))); if (head.unread) words.append(make("span", "sr-only", "Unread")); pick.append(sign(head.from[0]), words); row.append(pick); return [...before, row];
    }));
    if (account && !open && !draft && !root.dataset.sheet) overview();
    ui.more.hidden = !more; ui.none.hidden = !account || heads.length > 0; ui.none.textContent = find.from || find.words ? "No letter fits that." : "No letters here.";
  }

  // ── Nothing open: what is new ───────────────────────────────
  function overview() {
    const page = make("section", "mail-new"), fresh = heads.filter(head => head.unread), told = fresh.filter(head => sums.has(key(head))), left = fresh.length - told.length, art = make("img", "start-art"), actions = make("div", "pulse-actions");
    art.src = "./assets/start/mail.webp"; art.alt = "";
    page.append(art, make("h3", "", count ? count === 1 ? "1 new letter" : `${count} new letters` : "Nothing new"), make("p", "mail-quiet", doing || (left ? "Pick a letter to read it here, or let her tell you what is new." : "Pick a letter to read it here."))); page.lastChild.setAttribute("role", "status"); if (doing) page.dataset.busy = "true";
    if (doing) actions.append(button("Stop", () => { ++digest; doing = ""; overview(); }));
    else if (left) actions.append(button(told.length ? "Sum up the rest" : "Sum up what is new", () => void sumNew(), "jobs-main"));
    if (told.length && host.canSpeak()) actions.append(button(talking ? "Stop reading" : "Listen", () => { talking = !talking; if (talking) { const mine = told.map(head => `${whoWords(head.from[0])}. ${sums.get(key(head))}`).join("\n\n"); void Promise.resolve(host.speak(mine)).finally(() => { talking = false; if (page.isConnected) overview(); }); } else host.hush(); overview(); }));
    if (actions.children.length) page.append(actions);
    if (told.length) { const list = make("ol", "mail-digest"); list.append(...told.map(head => { const row = make("li"), pick = button("", () => void show(head)), words = make("span"); words.append(own(make("strong", "", whoWords(head.from[0]))), head.subject ? own(make("small", "", head.subject)) : make("small", "", "No subject"), own(make("span", "mail-gist", sums.get(key(head))))); pick.append(sign(head.from[0]), words); row.append(pick); return row; })); page.append(list); }
    ui.sheet.replaceChildren(page);
  }
  /** She reads the unread letters one after another. They stay unread. */
  async function sumNew() {
    const mine = ++digest, list = heads.filter(head => head.unread && !sums.has(key(head))).slice(0, AT_ONCE), still = () => mine === digest && root.open;
    for (const [at, head] of list.entries()) {
      doing = `She is reading ${at + 1} of ${list.length}.`; render();
      try { await sumUp(await letterOf(head), head, still); } catch (error) { if (!still()) return; wrong(error); if (!host.modelReady()) break; }
      if (!still()) return;
    }
    doing = ""; render();
  }

  // ── One letter ──────────────────────────────────────────────
  function sheet(...nodes) { ui.sheet.replaceChildren(...nodes); ui.sheet.scrollTop = 0; root.dataset.sheet = "letter"; }
  function close() { const was = waiting; if (draft) keepDraft(); open = null; draft = null; waiting = false; delete root.dataset.sheet; if (!account) ui.sheet.replaceChildren(); render(); if (was) host.answered(null); }
  const back = () => { const node = button("‹ Letters", close, "mail-back"); return node; };
  /** Fetch one letter. It stays unread unless the owner opened it here. */
  const letterOf = head => host.call("read", { account: account.id, folder: head.folder, uid: head.uid });
  async function show(head) {
    const mine = ++reading; if (draft) keepDraft(); draft = null; open = { ...head }; render(); sheet(back(), make("p", "mail-quiet", "Opening the letter."));
    try {
      const letter = await letterOf(head); if (mine !== reading) return; open = letter; paint(letter, head); ui.sheet.focus({ preventScroll: true });
      if (head.unread) { await host.call("mark", { account: account.id, folder: head.folder, uid: head.uid, seen: true }); head.unread = false; count = Math.max(0, count - 1); tally(); render(); }
    } catch (error) { if (mine === reading) { if (open?.text === undefined) sheet(back(), make("p", "mail-quiet", "This letter did not open.")); wrong(error); } }
  }
  const everyone = list => list.map(p => p.name ? `${p.name} (${p.address})` : p.address).join(", ");
  function paint(letter, head) {
    const page = make("article", "mail-letter"), from = letter.from[0], first = make("header"), sum = make("p", "mail-said"), to = answerTo(letter), tools = make("div", "pulse-actions");
    const who = make("div", "mail-writer"), names = make("div"); names.append(from ? own(make("p", "mail-from", from.name || from.address)) : make("p", "mail-from", "Unknown sender")); if (from?.name) names.append(make("small", "", from.address)); who.append(sign(from), names);
    first.append(letter.subject ? own(make("h3", "", letter.subject)) : make("h3", "", "No subject"), who); names.append(make("small", "", `${new Date(letter.when * 1000).toLocaleString(LOCALE, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" })} · to ${everyone([...letter.to, ...letter.cc]) || "you"}`));
    for (const warning of [from && falseName(from) ? `The name shown is an address, but this letter came from ${from.address}.` : "", to.odd]) if (warning) first.append(make("p", "mail-warn", warning));
    sum.hidden = !sums.has(key(head)); sum.textContent = sums.get(key(head)) ?? ""; sum.translate = sum.hidden; sum.setAttribute("role", "status");
    const summing = button("Sum it up", async () => { summing.disabled = true; sum.hidden = false; sum.dataset.busy = "true"; sum.translate = true; sum.textContent = "She is reading it."; try { const said = await sumUp(letter, head); own(sum).textContent = said; render(); } catch (error) { sum.textContent = plainTrouble(error); } delete sum.dataset.busy; summing.disabled = false; });
    tools.append(button("Reply", () => reply(letter), "jobs-main"), summing, ...letter.text && host.canSpeak() ? [listen(letter)] : []);
    const mark = button("Mark unread", async () => { try { await host.call("mark", { account: account.id, folder: head.folder, uid: head.uid, seen: false }); head.unread = true; ++count; tally(); close(); } catch (error) { wrong(error); } }, "mail-mark");
    const words = ownWords(letter.text), text = letter.text ? own(make("div", "mail-words", words)) : make("div", "mail-words", "This letter has no words in it.");
    // MAIL-3D-1: what came is a sheet of paper under its stamp; what Athena says of it stands outside, on her own plate.
    const paper = make("div", "mail-page"); paper.append(first, text); page.append(sum, paper); if (letter.text.trim().length > words.length + 20) { const older = make("details", "mail-older"); older.append(make("summary", "", "Show the letters under it"), own(make("div", "mail-words", letter.text))); paper.append(older); } if (letter.files.length) paper.append(make("p", "mail-files", `${letter.files.length === 1 ? "One file came" : `${letter.files.length} files came`} with it: ${letter.files.join(", ")}. Open ${letter.files.length === 1 ? "it" : "them"} in your mail app.`)); if (letter.cut) paper.append(make("p", "mail-files", "This letter is longer than what is shown here.")); paper.append(mark);
    if (host.modelReady() && to.to && !noAnswer(to.to)) { const ways = make("div", "mail-answers"); const row = make("div", "mail-ways"); row.append(...ANSWERS.map(([label, brief]) => button(label, () => reply(letter, inLanguage(brief))))); ways.append(make("small", "", "She writes the answer, you send it"), row); page.append(ways); }
    tools.classList.add("mail-tools"); sheet(back(), page, tools);
  }
  const listen = letter => { const pick = button("Listen", async () => { if (pick.dataset.on) { host.hush(); return; } pick.dataset.on = "true"; pick.textContent = "Stop reading"; try { await host.speak(ownWords(letter.text) || letter.text); } finally { delete pick.dataset.on; pick.textContent = "Listen"; } }); return pick; };
  async function ask(prompt, still = () => true) { for (;;) { if (!still()) throw new Error("Stopped."); if (!host.modelReady()) throw new Error("Her brain is not loaded yet. Load it first."); const reply = await host.ask(prompt); if (reply !== null) return reply; await host.wait(700); } }
  async function sumUp(letter, head, still) { const said = readSummary(await ask(sumPrompt(letter), still)); if (!said) throw new Error("She could not sum that up."); sums.set(key(head), said); return said; }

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
    const problem = make("p", "jobs-problem"), brief = input("text", values.brief ?? "", { maxLength: LIMITS.words, placeholder: "Tell her what to say" }), write = button("Write it for me", () => void compose()), help = make("div", "mail-brief"), paper = make("div", "mail-paper"), send = make("button", "jobs-main", "Send"), actions = make("div", "pulse-actions mail-tools"), people = make("div", "mail-people"); problem.setAttribute("role", "alert"); send.type = "submit"; text.placeholder = "Letter"; text.setAttribute("aria-label", "Letter"); people.hidden = true;
    let sure = "", dead = false, turn = 0;
    const said = () => ({ to: to.value, cc: cc.value, subject: subject.value, text: text.value, answers: values.answers, thread: values.thread, note: values.note, letter: values.letter, brief: brief.value });
    const mine = { live: () => !dead && !!(text.value.trim() || subject.value.trim() && !values.answers), values: said }; draft = mine;
    async function compose() {
      const wanted = brief.value.trim(); if (!wanted) { brief.focus(); return; } const at = ++turn; write.disabled = true; text.dataset.busy = "true"; problem.textContent = ""; say("She is writing it.");
      try { const made = readDraft(await ask(draftPrompt({ to: values.who || (values.letter ? values.letter.from[0]?.name : "") || to.value, brief: wanted, me: me(), letter: values.letter ?? null }), () => !dead && at === turn && draft === mine), subject.value); if (dead || at !== turn) return; text.value = made.text; if (!values.answers) subject.value = made.subject; say("Read it, change what you like, then press Send."); } catch (error) { if (!dead && draft === mine) { problem.textContent = plainTrouble(error); say(""); } }
      write.disabled = false; delete text.dataset.busy;
    }
    brief.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); void compose(); } }); for (const node of [to, cc, subject, text]) node.addEventListener("input", () => { sure = ""; send.textContent = "Send"; problem.textContent = ""; });
    function choose(list, name) { people.hidden = false; people.replaceChildren(make("p", "", list.length ? `Which ${name}?` : `I found no address for “${name}” in your letters. Type it above.`), ...list.length ? [] : [make("small", "", "Say “remember that”, the name and the address in the chat, and I will know it next time.")], ...list.slice(0, 6).map(p => button(`${p.name ? `${p.name}, ` : ""}${p.address}`, () => { to.value = [...readAddresses(to.value).good, p.address].join(", "); values.who = [values.who, p.name].filter(Boolean).join(" and "); people.hidden = true; }))); }
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy) return; const a = readAddresses(to.value), b = readAddresses(cc.value), bad = [...a.bad, ...b.bad];
      if (bad.length) { problem.textContent = `“${bad[0]}” is not an email address.`; return; } if (!a.good.length) { problem.textContent = "Who should get it? Type an email address."; to.focus(); return; } if (!text.value.trim()) { problem.textContent = "The letter is empty."; text.focus(); return; }
      // Numbers and passwords are easy to send by accident: one more press.
      if (host.secret(`${subject.value}\n${text.value}`) && sure !== text.value) { sure = text.value; send.textContent = "Send anyway"; problem.textContent = "This looks like it holds a card number, a password or another secret. Email is not a safe place for those."; return; }
      busy = true; send.disabled = true; problem.textContent = ""; say("Sending.");
      try { const note = await host.call("send", { account: account.id, letter: { to: a.good, cc: b.good, subject: subject.value, text: text.value, answers: values.answers, thread: values.thread } }); const done = `Sent to ${[...a.good, ...b.good].join(", ")}.${note ? ` ${note}` : ""}`; dead = true; const told = waiting; waiting = false; draft = null; kept = null; close(); say(done); if (told) host.answered(done); }
      catch (error) { send.disabled = false; say(""); problem.textContent = plainTrouble(error); } finally { busy = false; }
    });
    help.append(field("What should the letter say?", brief), write); const from = make("p", "mail-as", `From ${account.address}`); actions.append(send, button("Not now", close));
    const more = make("details", "mail-cc"); more.open = !!values.cc; more.append(make("summary", "", "Add a copy to someone"), field("Copy to", cc));
    // A letter with words in it asks to be sent. One not written yet says what it is.
    const title = values.text || values.brief ? values.answers ? "Send this answer?" : "Send this?" : values.answers ? "Your answer" : "New letter";
    form.append(make("h3", "", title), from); if (values.note) form.append(make("p", "mail-warn", values.note));
    paper.append(field("To", to), people, more, field("Subject", subject), help, text); form.append(paper, problem, actions);
    open = null; sheet(back(), form); root.dataset.sheet = "card"; render(); say(""); if (values.choices) choose(values.choices, values.wanted); if (values.brief && !values.text) void compose(); else (to.value ? text : to).focus();
  }

  /** The list of accounts itself did not open: say why on the page, which would stay empty. */
  function missing(error) { const page = make("section", "mail-new"), art = make("img", "start-art"), actions = make("div", "pulse-actions"); art.src = "./assets/start/quiet.webp"; art.alt = "";
    actions.append(button("Try again", () => void api.open(), "jobs-main")); page.append(art, make("h3", "", "Nothing to show right now"), make("p", "mail-quiet", lossWords(error)), actions); sheet(page); render(); say(""); }

  // ── Accounts ────────────────────────────────────────────────
  const envelope = (node, service) => node.style.setProperty("--icon", `url(./assets/mail/${service.id}.webp)`);
  // LINK-STEPS-1. An address says by its ending which service it is; any other has the plain envelope.
  const serviceOf = address => { const at = String(address).split("@").pop().toLowerCase(), id = /^(gmail|googlemail)\./.test(at) ? "gmail" : /^(icloud|me|mac)\.com$/.test(at) ? "icloud" : /^(yahoo|aol|ymail)\./.test(at) ? "yahoo" : /^fastmail\./.test(at) ? "fastmail" : ""; return SERVICES.find(each => each.id === id) ?? SERVICES.at(-1); };
  function linking(service = null) {
    if (draft) keepDraft(); draft = null; open = null; const box = make("section", "mail-letter mail-linking"); let sure = "";
    if (!host.native()) { sheet(back(), make("p", "mail-quiet", "Linking your email needs the installed Athena app.")); render(); return; }
    if (service) {
      const form = make("form", "cal-form"), steps = make("ol", "cal-steps"), problem = make("p", "jobs-problem"), send = make("button", "jobs-main", "Link it"), actions = make("div", "pulse-actions"); problem.setAttribute("role", "alert"); send.type = "submit"; for (const step of service.steps) steps.append(make("li", "", step));
      const address = input("text", "", { maxLength: 254, required: true, inputMode: "email", spellcheck: false }), name = input("text", host.ownerName(), { maxLength: 80 }), password = input("password", "", { maxLength: 500, required: true, autocomplete: "new-password" }), read = input("text", "", { maxLength: 200, required: !!service.servers, placeholder: "imap.example.org", spellcheck: false }), send1 = input("text", "", { maxLength: 200, required: !!service.servers, placeholder: "smtp.example.org", spellcheck: false });
      form.append(field("Your email address", address), field("App password", password), field("Your name, as others see it", name)); if (service.servers) form.append(field("Server for reading (IMAP)", read), field("Server for sending (SMTP)", send1)); actions.append(send, button("Back", () => linking())); form.append(problem, actions);
      form.addEventListener("submit", async event => { event.preventDefault(); send.disabled = true; problem.textContent = ""; say("Trying it."); try { const made = await host.call("link", { name: name.value.trim(), address: address.value.trim(), password: password.value, read: read.value.trim(), send: send1.value.trim() }); password.value = ""; await load(); account = accounts.find(a => a.id === made.id) ?? account; close(); await refresh({}); if (first) { const { wish, ...start } = first; first = null; card({ ...start, ...await whoIs(wish) }); } } catch (error) { send.disabled = false; say(""); problem.textContent = plainTrouble(error); } });
      const pair = make("div", "mail-link"); pair.append(steps, form); box.append(make("h3", "mail-service", `Link ${service.name}`), pair, make("p", "pulse-note", "The password is kept on this device only. The chat and her model never see it.")); envelope(box.firstChild, service); sheet(back(), box); render(); address.focus(); return;
    }
    const note = () => make("p", "pulse-note", "Outlook.com and Hotmail can't be linked yet: Microsoft lets in only apps registered with them. Letters go only between this device and your mail service, and her model reads them on this device.");
    if (!accounts.length) {
      const page = startPage(document, { picture: "mail", title: "Link your email", words: "She can read your letters to you, sum them up and write answers. Nothing is sent until you press Send.", ask: false,
        ideas: SERVICES.map(each => ({ title: each.name, line: each.line, icon: "mail", act: () => linking(each) })), more: [note()] }); [...page.querySelectorAll(".start-glyph")].forEach((node, index) => envelope(node, SERVICES[index])); sheet(back(), page); render(); return;
    }
    box.append(make("h3", "", "Linked email"));
    for (const a of accounts) { const row = make("div", "cal-link mail-linked"), words = make("div"); envelope(row, serviceOf(a.address)); words.append(make("strong", "", a.address)); const off = button("Unlink", async () => { if (sure !== a.id) { sure = a.id; off.textContent = "Yes, unlink"; return; } try { await host.call("unlink", { id: a.id }); heads = []; sums = new Map(); await load(); linking(); say(`${a.address} is no longer linked. Nothing in it was changed.`); if (account) void refresh({}); } catch (error) { wrong(error); } }); row.append(words, off); box.append(row); }
    box.append(make("p", "", "Link another one:")); const grid = make("div", "cal-services"); for (const each of SERVICES) { const pick = button(each.name, () => linking(each), "mail-service"); envelope(pick, each); grid.append(pick); } box.append(grid, note()); sheet(back(), box); render();
  }

  ui.search.addEventListener("submit", event => { event.preventDefault(); const words = ui.words.value.trim(); void refresh(words ? { words } : {}); });
  ui.words.addEventListener("input", () => { if (!ui.words.value && (find.words || find.from)) void refresh({}); });
  for (const [node, unread] of [[ui.all, false], [ui.unread, true]]) node.addEventListener("click", () => { const { unread: _, ...asked } = find; void refresh(unread ? { ...asked, unread } : asked); });
  // Up and down go from letter to letter, as in any mail app.
  ui.letters.addEventListener("keydown", event => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key], rows = [...ui.letters.querySelectorAll(".mail-row")], at = rows.indexOf(document.activeElement); if (!step || at < 0) return;
    event.preventDefault(); rows[Math.min(rows.length - 1, Math.max(0, at + step))].focus();
  });
  ui.more.addEventListener("click", () => void refresh(find, heads.length)); ui.write.addEventListener("click", () => card(kept ?? {})); ui.link.addEventListener("click", () => linking()); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("cancel", event => { if (root.dataset.sheet) { event.preventDefault(); close(); } });
  root.addEventListener("close", () => { ++reading; ++listing; ++digest; doing = ""; if (talking) { talking = false; host.hush(); } first = null; if (draft) keepDraft(); const was = waiting; draft = null; waiting = false; if (was) host.answered(null); delete root.dataset.sheet; ui.sheet.replaceChildren(); });

  /** Everyone named, as far as a note or a letter gives the address. The first who is still open is asked for on the card. */
  async function whoIs(to) {
    if (!to) return {}; if (to === "me") return { to: account.address, who: me() }; const sure = [], who = []; let open = null;
    for (const wanted of everyName(to)) {
      const noted = isAddress(wanted) ? "" : host.known(wanted), found = noted ? [{ name: wanted, address: noted }] : isAddress(wanted) ? [{ name: "", address: wanted }] : peopleNamed(wanted, (await fetch({ from: wanted }).catch(() => ({ heads: [] }))).heads.flatMap(h => h.from));
      if (found.length === 1) { sure.push(found[0].address); if (found[0].name) who.push(found[0].name); } else open ??= { choices: found, wanted };
    }
    return { to: sure.join(", "), who: who.join(" and "), ...open };
  }
  async function begin() { if (!root.open) root.showModal(); ui.title.focus({ preventScroll: true });
    // The list of accounts can take a while: a word instead of an empty page.
    const slow = setTimeout(() => { if (!account && !draft) sheet(make("p", "mail-quiet", "One moment."), ghostLines(document, "rows", 6)); }, 400);
    try { await load(); } finally { clearTimeout(slow); } render(); }
  const api = {
    load, fetch, letterOf, sumUp,
    /** From the chat: one letter opened here, or marked. */
    async show(head) { try { await begin(); void refresh({}); await show(head); } catch (error) { wrong(error); } },
    async mark(head, seen) { await host.call("mark", { account: account.id, folder: head.folder, uid: head.uid, seen }); head.unread = !seen; },
    get isOpen() { return root.open; }, get account() { return account; },
    async open() { try { await begin(); if (account) { close(); await refresh({}); } else linking(); } catch (error) { wrong(error); if (!account && !draft) missing(error); } },
    /** The sheet where accounts are linked and unlinked, at the steps of one service when it was named. */
    async link(id = "") { try { await begin(); linking(SERVICES.find(each => each.id === id) ?? null); } catch (error) { wrong(error); if (!account && !draft) missing(error); } },
    /** Show what a chat answer was about. */
    async find(asked) { try { await begin(); close(); ui.words.value = asked.words ?? asked.from ?? ""; await refresh(asked); } catch (error) { wrong(error); } },
    /** A letter asked for in the chat, waiting on its card. */
    async write({ to, brief }) { await begin(); card({ brief, ...await whoIs(to) }, true); void refresh({}); },
    /** Something she wrote in the chat, as a letter to look over. With no email linked it waits until one is. */
    async letter({ subject, text, to = "" }) {
      try {
        const start = { subject: subject.slice(0, LIMITS.subject), text: text.slice(0, LIMITS.body) }; await begin(); if (!account) { linking(); first = { ...start, wish: to }; say("Link your email once, and your letter opens here."); return; }
        const older = kept; card({ ...start, ...await whoIs(to) });
        // A draft the owner wrote is worth more than a copy of an answer that still stands in the chat.
        if (older) { const mine = draft, live = mine.live; mine.live = () => live() && mine.values().text !== start.text; kept = older; render(); }
        void refresh({});
      } catch (error) { wrong(error); }
    },
    /** The letter that was put away with "Not now", if its words are still here. */
    get kept() { return kept; },
    /** That letter on its card again, with new words, or to be written again when `text` is empty. */
    async again(change = {}) { await begin(); card({ ...kept, ...change }, true); void refresh({}); },
    async reply(head, brief) { await begin(); const letter = await letterOf(head); reply(letter, brief, true); void refresh({}); },
    forget() { heads = []; count = 0; sums = new Map(); kept = first = null; },
  };
  return api;
}
