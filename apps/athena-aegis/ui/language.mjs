/**
 * LANG-1: the language of her menus and of her answers.
 *
 * The app is written in English. A pack (ui/lang/<code>.mjs) maps whole
 * English texts to one other language, and `{}` in a text stands for a name or
 * a number. The page is translated as it is drawn, so no screen needs to know
 * about languages; a text without a translation stays in English.
 */
import { deviceStorage } from "./device-storage.mjs";
import { dayWords, dueWords, figureWords, repeatWords } from "./due-words.mjs";

export const LANGUAGE_KEY = "athena.language.v1";
/** How each of them says hello, on the Language page (HELLO-1). */
const HELLO = Object.freeze({ en: "Hello", es: "Hola", fr: "Bonjour", de: "Hallo", it: "Ciao", pt: "Olá" });
/** `english` is what native code is told; it knows the same codes (persona.rs). */
export const LANGUAGES = Object.freeze([
  { code: "en", name: "English" }, { code: "es", name: "Español" }, { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" }, { code: "it", name: "Italiano" }, { code: "pt", name: "Português (Brasil)" },
].map(Object.freeze));
const known = code => LANGUAGES.some(l => l.code === code);

/** "auto" follows the device; anything unknown is English. */
export function pickLanguage(saved, device = []) {
  if (known(saved)) return saved;
  const first = String(device[0] ?? "").toLowerCase().split("-")[0];
  return known(first) ? first : "en";
}
export function savedLanguage(storage = deviceStorage()) { try { const kept = storage?.getItem(LANGUAGE_KEY); return known(kept) ? kept : "auto"; } catch { return "auto"; } }
export function saveLanguage(code, storage = deviceStorage()) { try { if (known(code)) storage.setItem(LANGUAGE_KEY, code); else storage.removeItem(LANGUAGE_KEY); return true; } catch { return false; } }

const flat = text => text.replace(/\s+/g, " ").trim(), LONGEST = 1200;
/** A function from English to the pack's language; null when there is no translation. `when` says a day or a length of time in it. */
export function makeTranslator(pack, when = () => null) {
  const exact = new Map(), forms = [];
  for (const [from, to] of Object.entries(pack)) {
    if (!from.includes("{}")) { exact.set(from, to); continue; }
    const words = from.split("{}"), fixed = from.length - 2 * (words.length - 1);
    forms.push({ words, to, fixed, form: null });
  }
  // Made when a text first looks like it, so that 1,700 patterns cost the start nothing.
  const pattern = each => each.form ??= new RegExp(`^${each.words.map(part => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    // "{} of {}" is for "3 of 24". It must not catch every sentence with an "of" in it.
    .join(each.fixed < 6 ? "(.{1,24}?)" : "(.{1,240}?)")}$`, "u");
  // The most particular form wins.
  forms.sort((a, b) => b.fixed - a.fixed);
  // Comparing plain words first keeps hundreds of forms cheap on every text drawn.
  const could = (text, words) => {
    if (!text.startsWith(words[0]) || !text.endsWith(words.at(-1))) return false;
    let at = 0;
    return words.every(word => { const found = text.indexOf(word, at); at = found + word.length; return found >= 0; });
  };
  // FORMS-NEAR-1: of 1,700 forms only those that begin and end with the letters of the text are tried, still the most
  // particular first. Names and notes people wrote went through all of them, each time a list was drawn.
  const near = new Map(), formsFor = text => {
    const first = text[0], last = text.at(-1), key = first + last; let some = near.get(key);
    if (!some) near.set(key, some = forms.filter(({ words }) => (!words[0] || words[0][0] === first) && (!words.at(-1) || words.at(-1).at(-1) === last)));
    return some;
  };
  const filled = (text, inner = false) => {
    for (const each of formsFor(text)) {
      if (!could(text, each.words) || inner && each.fixed < 12) continue;
      // A short form takes a long gap only for a text that is known itself: "See: " before the name of a list.
      if (each.fixed < 6 && each.words.length === 2 && text.length > each.fixed + 24) {
        const inside = exact.get(text.slice(each.words[0].length, text.length - each.words[1].length)); if (inside === undefined) continue;
        return each.to.replace("{}", () => inside);
      }
      const found = pattern(each).exec(text);
      // A gap may hold a known text itself, such as the name of a planet, or a long one with a gap of its own: "Open view: Molecules. Turn 147 molecules ...".
      if (found) { let next = 1; return each.to.replace(/\{\}/g, () => { const words = found[next++]; return exact.get(words) ?? when(words) ?? (inner || words.length < 20 ? null : filled(words, true)) ?? words; }); }
    }
    return null;
  };
  // A name that stands as a sentence, "Hemoglobin. It has 4 chains ...", is known without its full stop.
  const known = text => exact.get(text) ?? (text.endsWith(".") && exact.has(text.slice(0, -1)) ? `${exact.get(text.slice(0, -1))}.` : undefined);
  return raw => {
    const text = flat(String(raw ?? ""));
    if (!text || text.length > LONGEST || !/\p{L}/u.test(text)) return null;
    const plain = known(text); if (plain !== undefined) return plain;
    // Several sentences, each known: "Good evening, Kim. Welcome back."
    const sentences = text.split(/(?<=[.?!]) (?=[\p{Lu}\p{N}])/u);
    // They go first, so the gap for a name never swallows the next sentence.
    if (sentences.length > 1) {
      // SENTENCES-RUN-1: two sentences that are known together stay known behind or before another one: "Venus. " and what is told about it.
      const all = []; let at = 0;
      while (at < sentences.length) {
        let many = Math.min(5, sentences.length - at), said; for (; many > 1; many--) if ((said = known(sentences.slice(at, at + many).join(" "))) !== undefined) break;
        said ??= known(sentences[at]) ?? filled(sentences[at]); if (said === null) break;
        all.push(said); at += many;
      }
      if (at === sentences.length) return all.join(" ");
    }
    return filled(text);
  };
}

/** LINE-END-1: French puts a space before ? ! : ; » and after «. One that never breaks, so that no line begins with a lone "?". */
export const french = text => text?.replace(/(?<=\S) (?=[?!:;»%](?![\p{L}\p{N}]))/gu, "\u00a0").replace(/« /g, "«\u00a0") ?? null;

/** What people and models wrote stays as they wrote it. */
const LEAVE = "[translate=no],textarea,script,style,[contenteditable=true],.message-content:not(.progress-content,[data-local]),code,pre,svg";
const FIELD = /^(?:INPUT|TEXTAREA|DIV|SECTION|OL|UL|PRE|SVG)$/i;
const ATTRIBUTES = ["aria-label", "title", "placeholder", "alt", "aria-roledescription", "aria-valuetext", "data-label"];

export function translatePage(root, translate, { missing } = {}) {
  const written = new WeakMap();
  const text = node => {
    const from = node.data;
    if (written.get(node) === from || !from.trim() || node.parentElement?.closest(LEAVE)) return;
    const to = translate(from);
    if (to === null) return void missing?.(flat(from));
    const [, before, after] = /^(\s*)[\s\S]*?(\s*)$/.exec(from), next = before + to + after;
    written.set(node, next); if (next !== from) node.data = next;
  };
  const attributes = (element, names = ATTRIBUTES) => {
    // FIELD-WORDS-1: translate=no on a field or a list keeps what is written in it. Its own example and name are the app's words.
    if ((FIELD.test(element.tagName) ? element.parentElement : element)?.closest("[translate=no]")) return;
    for (const name of names) {
      const from = element.getAttribute(name); if (!from) continue;
      const kept = written.get(element) ?? {}; if (kept[name] === from) continue;
      const to = translate(from); if (to === null) { missing?.(flat(from)); continue; }
      written.set(element, { ...kept, [name]: to }); if (to !== from) element.setAttribute(name, to);
    }
  };
  const all = top => {
    if (top.nodeType === 3) return text(top);
    if (top.nodeType !== 1) return;
    attributes(top);
    const walk = document.createTreeWalker(top, 5 /* elements and text */);
    while (walk.nextNode()) walk.currentNode.nodeType === 3 ? text(walk.currentNode) : attributes(walk.currentNode);
  };
  // LATER-WORDS-1: the pages that are still closed, nearly everything in index.html, wait until nobody is waiting for them, or until they open.
  const later = new Set(root.querySelectorAll("dialog:not([open])"));
  const catchUp = page => { if (later.delete(page)) all(page); };
  const visit = node => {
    if (node.nodeType === 3) return text(node);
    if (node.nodeType !== 1 || later.has(node)) return;
    attributes(node); for (let child = node.firstChild; child; child = child.nextSibling) visit(child);
  };
  visit(root);
  const idle = globalThis.requestIdleCallback ?? (run => setTimeout(run, 60));
  const rest = () => { const end = performance.now() + 6; for (const page of later) { catchUp(page); if (performance.now() > end) break; } if (later.size) idle(rest); };
  if (later.size) setTimeout(() => idle(rest), 1500);
  // Runs before the next frame is painted, so English never flashes by.
  new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === "characterData") text(change.target);
      else if (change.attributeName === "open") catchUp(change.target);
      else if (change.type === "attributes") attributes(change.target, [change.attributeName]);
      else change.addedNodes.forEach(all);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: later.size ? [...ATTRIBUTES, "open"] : ATTRIBUTES });
}

/**
 * Write words only when they changed. A screen that redraws many times a
 * second must compare with what it wrote, not with what is on the page now.
 */
const last = new WeakMap();
export function setWords(node, words) { if (last.get(node) === words) return false; last.set(node, words); node.textContent = words; return true; }

export const language = pickLanguage(savedLanguage(), globalThis.navigator?.languages ?? []);
let translator = null;
/** Asked for while the rest of the app is still being read, so that nothing waits for it. */
const coming = language === "en" ? null : [import(`./lang/${language}.mjs`), import("./answer-abroad.mjs")]; coming?.forEach(each => each.catch(() => {}));
/** SAY-ABROAD-1: her ready answers about the weather, a sum, a list or the calendar, which are put together from many parts. */
let answers = null;
/** For dates and numbers. English keeps the American order it always had. */
export const LOCALE = { en: "en-US", pt: "pt-BR" }[language] ?? language;
/** A whole answer of her own tools in the chosen language, or as it is: for what is drawn, spoken and copied. */
export const readyAnswer = text => answers?.(text, language, translator) ?? text;
/** One text in the chosen language, for what is spoken or kept rather than drawn. */
export const inLanguage = text => answers?.(text, language, translator) ?? translator?.(text) ?? text;
/** CRY-ABROAD-1: these texts in another language than the chosen one, for a cry for help that was written in it. As they are where one is missing. */
export async function inTongue(texts, code) {
  if (code === language || code === "en") return texts.map(text => code === "en" ? text : inLanguage(text));
  try { const say = makeTranslator((await import(`./lang/${code}.mjs`)).default), all = texts.map(text => say(text)); return all.every(Boolean) ? all : texts.map(inLanguage); } catch { return texts.map(inLanguage); }
}
/** QUOTES-1: somebody's words in quotation marks, as this language writes them. */
const QUOTES = { de: ["„", "“"], fr: ["«\u00a0", "\u00a0»"], es: ["«", "»"] };
export const quoted = words => { const [open, close] = QUOTES[language] ?? ["“", "”"]; return `${open}${words}${close}`; };
/** FIND-OWN-1: the words people look for things with in this language, once they are read. */
let found = null, asked = null;
export const ownWords = () => found;
/** DATES-1, FIGURES-1: a day, a clock or a number the page wrote the English way. */
const local = words => words ? dayWords(words, language) ?? figureWords(words, language) ?? repeatWords(words, language) ?? dueWords(words, language) : null;
export async function startLanguage(root = document.body) {
  if (language === "en") return;
  try { translator = makeTranslator((await coming[0]).default, words => dueWords(words, language) ?? local(words) ?? (/^your .{1,60} timer$/i.test(words) ? translator(words) : null)); const plain = translator, tidy = language === "fr" ? french : text => text; translator = text => { const said = flat(String(text ?? "")); return tidy(repeatWords(said, language) ?? plain(text) ?? local(said)); }; } catch { return; }
  try { answers = (await coming[1]).answerAbroad; } catch { /* The packs still say what they can. */ }
  document.documentElement.lang = language;
  translatePage(root, translator);
  import(`./findwords/${language}.mjs`).then(words => { found = words; }, () => {});
  import("./open-abroad.mjs").then(read => { asked = read.openAbroad; }, () => {});
}

const OPEN = {
  en: "open|show(?: me)?", es: "abre|abrir|muéstrame|muestra", fr: "ouvre|ouvrez|ouvrir|montre-moi|montrez-moi|affiche|affichez", de: "öffne|zeig(?:e)?(?: mir)?",
  it: "apri|aprire|mostrami|mostra", pt: "abra|abre|abrir|mostre|mostra",
};
/**
 * "Abre el ajedrez": the menu target of a screen asked for by its name in the
 * chosen language. English has its own, richer commands.
 */
export function openByName(content, tools, translate = inLanguage, code = language) {
  if (code === "en" || !OPEN[code]) return null;
  const said = new RegExp(`^(?:athena,? )?(?:${OPEN[code]}) (.{2,40})$`, "u").exec(plain(content));
  const exact = said && named(said[1], tools, translate); if (exact) return exact;
  // OPEN-ABROAD-1: the many other ways people ask for a page, once that reader is here.
  return asked?.(content, code, tools.flatMap(tool => tool.target ? [tool.name, tool.also].filter(Boolean).map(called => [translate(called) ?? called, tool.target]) : []), found ?? {}) ?? null;
}
const plain = text => text.toLowerCase().normalize("NFC").replace(/[.!?¡¿«»“”„"]/gu, "").replace(/\s+/g, " ").trim();
function named(words, tools, translate) {
  const name = words.replace(/^(?:el|la|los|las|le|les|l['’]|die|der|das|den|dem|il|lo|gli|i|o|a|os|as) ?(?=\p{L}{3})/u, "");
  return tools.find(tool => [tool.name, tool.also].some(called => called && [name, words].includes(plain(translate(called) ?? called))))?.target ?? null;
}

// Short words that are common in one of these languages and rare in the others.
const TELLS = Object.entries({
  en: "the and is are you your of to for with this that it was have not what from they will can i",
  es: "el los las una es y que de con por para está son muy pero más su lo te esto eres hola qué cómo sí",
  fr: "le les des une est et que dans avec pour vous je pas sur ce cette sont mais plus votre qui au du bonjour où très",
  de: "der die das und ist ein eine nicht ich du mit für auf von den dem zu sind es im auch wie hallo sie",
  it: "il gli una è e che di con per non sono della ma più anche questo questa come nel ciao tuo sei",
  pt: "o os uma é e que de com para não são mais mas você em no na seu isso como olá está um do da",
}).map(([code, words]) => [code, new Set(words.split(" "))]);
/** Which language a text is written in, or `fallback` when it is too short to tell. */
export function languageOf(text, fallback = language) {
  const words = String(text).toLowerCase().match(/\p{L}+/gu) ?? [];
  const scores = TELLS.map(([code, tells]) => [words.filter(word => tells.has(word)).length, code]).sort((a, b) => b[0] - a[0]);
  return scores[0][0] >= 2 && scores[0][0] > scores[1][0] ? scores[0][1] : fallback;
}

/** The language to ask an answer in: the menus', or none when the owner wrote in another. */
export const replyLanguage = (said = "", code = language) => code === "en" || languageOf(said, code) !== code ? null : code;

/** Her ears and her voice in more than English, on the translator's native half. */
export function createTongues(invoke, code = language) {
  const own = LANGUAGES.find(l => l.code === code)?.name;
  return Object.freeze({
    /** What the voice player calls: the same words, said in the language they are written in. */
    speak(command, args) {
      const said = command === "athena_speak" ? languageOf(args.text, code) : "en";
      if (said === "en") return invoke(command, args);
      if (said === "de") return Promise.reject(new Error("She cannot speak German aloud yet. Her answer is on the screen."));
      return invoke("athena_speak_in", { ...args, lang: said });
    },
    /** One recording in, its words out. English keeps its smaller, faster ears. */
    async hear(audio, pack) {
      if (code === "en") return invoke("athena_hear", audio);
      const can = await invoke("athena_languages");
      if (!can?.ready) throw new Error(`To understand ${own}, she needs “Other languages” from Downloads.`);
      return (await invoke("athena_hear_in", pack([code, "en"], audio)))?.text ?? "";
    },
    warm: () => code === "en" ? invoke("athena_hearing_warm") : invoke("athena_languages_warm", { on: true }),
    async about() {
      if (code === "en") return { text: "", missing: false };
      const can = await invoke("athena_languages");
      return can?.ready ? { text: can.speaks?.includes(code) ? "She understands your voice in this language and answers aloud in it." : "She understands your voice in this language. She cannot speak it aloud yet, so her answers are on the screen.", missing: false }
        : { text: "To understand your voice in this language she needs one more download: Other languages, 375 MB.", missing: true };
    },
  });
}

export function createLanguagePage(root, host) {
  const part = Object.fromEntries([...root.querySelectorAll("[data-language]")].map(node => [node.dataset.language, node]));
  const draw = () => {
    const chosen = savedLanguage();
    part.list.replaceChildren(...["auto", ...LANGUAGES.map(l => l.code)].map(code => {
      const label = document.createElement("label"), pick = document.createElement("input"), name = document.createElement("span");
      pick.type = "radio"; pick.name = "athena-language"; pick.value = code; pick.checked = code === chosen;
      name.textContent = code === "auto" ? "Same as this device" : LANGUAGES.find(l => l.code === code).name;
      if (code !== "auto") { name.lang = code; name.translate = false; }
      pick.addEventListener("change", () => {
        const busy = host.busy(); if (busy) { host.notify("Finish what she is doing first."); return draw(); }
        const before = language;
        if (!saveLanguage(code)) { host.notify("This device would not save that choice. It lasts until the app closes."); return draw(); }
        if (pickLanguage(savedLanguage(), navigator.languages) !== before) host.restart();
      });
      const hello = document.createElement("b"); hello.ariaHidden = "true"; hello.translate = false; if (HELLO[code]) { hello.lang = code; hello.textContent = HELLO[code]; }
      label.append(pick, name, hello); return label;
    }));
  };
  part.close.addEventListener("click", () => root.close());
  part.get.addEventListener("click", () => { root.close(); host.downloads(); });
  return Object.freeze({
    open() {
      if (!root.open) root.showModal(); draw();
      void Promise.resolve(host.voice?.()).then(about => { part.voice.textContent = about?.text ?? ""; part.get.hidden = !about?.missing; }, () => {});
    },
  });
}
