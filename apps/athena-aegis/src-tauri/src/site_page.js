// SITE-USE-1: runs inside the page Athena is using, in the site's own window.
// "look" lists what can be read and pressed; "act" does one thing to one
// listed control, and only while that control is still what it was when she
// looked. It decides nothing: what may happen is settled in site-rules.mjs.
(function (command) {
  "use strict";
  const MAX = 90;
  const flat = (text, most = 120) => String(text ?? "").replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").trim().slice(0, most);
  const SENSITIVE = /pass ?word|pass ?code|passphrase|\bpin\b|\b(?:otp|2fa|cvv|cvc|csc|ssn|iban)\b|one.?time|verification code|security code|auth.*code|card ?(?:number|no\b|holder)|name on card|credit card|debit card|expir(?:y|ation|es)|social security|routing number|account number|sort code|secret|api.?key/i;
  const SENSITIVE_FILL = /^(?:cc-|one-time-code|current-password|new-password)/;
  const shown = el => {
    if (el.closest("[hidden],[inert],[aria-hidden=true]")) return false;
    const box = el.getBoundingClientRect(), style = getComputedStyle(el);
    return box.width > 1 && box.height > 1 && style.visibility === "visible" && style.display !== "none" && Number(style.opacity) > .05;
  };
  // A styled checkbox is often invisible itself, with only its label drawn.
  const drawn = el => shown(el) || (/^(?:checkbox|radio)$/.test(el.type) && [...el.labels ?? []].some(shown));
  function label(el) {
    const by = el.getAttribute("aria-labelledby");
    const named = by && by.split(/\s+/).map(id => el.getRootNode().getElementById?.(id)?.textContent ?? "").join(" ");
    const own = [...el.labels ?? []].map(l => { const copy = l.cloneNode(true); copy.querySelectorAll("input,select,textarea,script,style").forEach(x => x.remove()); return copy.textContent; }).join(" ");
    const isField = /^(?:INPUT|SELECT|TEXTAREA)$/.test(el.tagName), isPress = /^(?:submit|button|image|reset)$/.test(el.type) && el.tagName === "INPUT";
    for (const text of [el.getAttribute("aria-label"), named, own, isPress ? el.value || el.alt || el.type : "", isField ? el.placeholder : el.innerText, el.title, el.querySelector?.("img[alt]")?.alt, el.querySelector?.("svg title")?.textContent, isField ? el.name : ""])
      if (flat(text)) return flat(text);
    return "";
  }
  function kindOf(el) {
    const role = el.getAttribute("role"), tag = el.tagName, type = el.type;
    if (tag === "SELECT") return "choice";
    if (tag === "INPUT" && /^(?:checkbox|radio)$/.test(type) || /^(?:checkbox|radio|switch)$/.test(role ?? "")) return "tick";
    if (tag === "INPUT" && type === "file") return "file";
    if (tag === "TEXTAREA" || el.isContentEditable || tag === "INPUT" && !/^(?:submit|button|image|reset)$/.test(type)) return "field";
    return tag === "A" && el.href && /^https?:/.test(el.href) && role !== "button" ? "link" : "button";
  }
  const secret = el => el.type === "password" || SENSITIVE_FILL.test(el.autocomplete ?? "") || SENSITIVE.test(`${label(el)} ${el.name ?? ""} ${el.id ?? ""}`.replace(/[_-]/g, " "));
  const value = el => el.tagName === "SELECT" ? flat(el.selectedOptions[0]?.textContent) : el.isContentEditable ? flat(el.innerText, 300) : flat(el.value, 300);
  const ticked = el => el.checked ?? el.getAttribute("aria-checked") === "true";

  function filled(form) {
    return [...form.elements].filter(el => el.type !== "hidden" && !/^(?:submit|button|image|reset|fieldset)$/.test(el.type) && el.tagName !== "FIELDSET" && el.tagName !== "OUTPUT" && !el.disabled)
      .flatMap(el => /^(?:checkbox|radio)$/.test(el.type) ? el.checked ? [{ label: label(el), value: "ticked" }] : []
        : el.type === "file" ? el.files.length ? [{ label: label(el), value: `${el.files.length} file` }] : []
        : value(el) ? [{ label: label(el), value: secret(el) ? "hidden" : value(el) }] : []).slice(0, 40);
  }
  function describe(el) {
    const kind = kindOf(el), form = el.form ?? el.closest("form"), out = { kind, label: label(el) };
    if (kind === "link") out.to = el.href.slice(0, 2048);
    if (kind === "field") Object.assign(out, { value: secret(el) ? "" : value(el), type: el.type ?? "text", needed: !!el.required });
    if (kind === "choice") Object.assign(out, { value: value(el), options: [...el.options].filter(o => !o.disabled).slice(0, 40).map(o => flat(o.textContent, 60)) });
    if (kind === "tick") out.on = !!ticked(el);
    if (/^(?:field|choice)$/.test(kind) && secret(el)) out.secret = true;
    if (kind === "button") {
      out.opens = el.tagName === "SUMMARY" || el.hasAttribute("aria-expanded") || el.hasAttribute("aria-haspopup") || el.getAttribute("role") === "tab";
      out.sends = !!form && el.type === "submit" || el.type === "image";
    }
    if (form) {
      const fields = [...form.elements].filter(x => /^(?:INPUT|TEXTAREA|SELECT)$/.test(x.tagName) && !/^(?:hidden|submit|button|image|reset)$/.test(x.type));
      out.form = { method: form.method === "post" ? "post" : "get", action: String(form.getAttribute("action") ? new URL(form.getAttribute("action"), location.href) : location.href).slice(0, 2048),
        search: form.method !== "post" && !fields.some(secret) && (!!form.closest("[role=search],search") || fields.some(x => x.type === "search" || /^(?:q|query|s|search|k|keywords?)$/i.test(x.name ?? "") || /search/i.test(label(x)))) };
    }
    return out;
  }
  const mark = seen => JSON.stringify([seen.kind, seen.label, seen.to ?? "", seen.sends ?? "", seen.form?.method ?? "", seen.form?.action ?? ""]);

  function gather(root, out) {
    for (const el of root.querySelectorAll("*")) {
      if (el.matches("a[href],button,input:not([type=hidden]),select,textarea,summary,[contenteditable=true],[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=option],[role=menuitem]") && !el.disabled && el.getAttribute("aria-disabled") !== "true" && drawn(el)) out.push(el);
      if (el.shadowRoot) gather(el.shadowRoot, out);
    }
    return out;
  }
  function look() {
    const all = [], seenLinks = new Set();
    for (const el of gather(document, [])) {
      const is = describe(el);
      if (!is.label && is.kind !== "field" && is.kind !== "choice") continue;
      if (is.kind === "link") { const key = is.to + is.label; if (seenLinks.has(key)) continue; seenLinks.add(key); }
      const box = el.getBoundingClientRect();
      all.push({ el, is, near: box.bottom > 0 && box.top < innerHeight });
    }
    // What is on screen comes first; fields and buttons are kept before links.
    const rank = ({ near, is }) => (near ? 0 : 2) + (is.kind === "link" ? 1 : 0);
    const kept = all.map((each, order) => ({ ...each, order })).sort((a, b) => rank(a) - rank(b) || a.order - b.order).slice(0, MAX).sort((a, b) => a.order - b.order);
    Object.defineProperty(window, "__athenaSeen", { value: kept.map(({ el, is }) => ({ el, mark: mark(is) })), configurable: true });
    const dialog = [...document.querySelectorAll("dialog[open],[role=dialog],[role=alertdialog]")].find(shown);
    const main = [...document.querySelectorAll("main,[role=main],article")].find(el => shown(el) && el.innerText.trim().length > 200);
    const body = document.body;
    const words = text => String(text ?? "").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
    const challenge = /just a moment|attention required|are you a robot|verify you are human|unusual traffic/i.test(document.title + " " + (body?.innerText ?? "").slice(0, 400))
      || [...document.querySelectorAll("iframe")].some(f => /captcha|challenges\.cloudflare/i.test(f.src) && shown(f) && f.getBoundingClientRect().height > 60);
    return { url: location.href, title: flat(document.title, 200), ready: document.readyState !== "loading", challenge,
      text: words([dialog?.innerText, (main ?? body)?.innerText].filter(Boolean).join("\n")).slice(0, 24000),
      controls: kept.map(({ is, near }, id) => ({ id: id + 1, near, ...is })), more: all.length - kept.length,
      at: Math.round(100 * scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)) };
  }
  const tell = (el, ...names) => names.forEach(name => el.dispatchEvent(new Event(name, { bubbles: true })));
  function act({ kind, id, text, mark: want }) {
    if (kind === "scroll") { scrollBy({ top: innerHeight * .85, behavior: "instant" }); return { ok: true }; }
    if (kind === "back") { history.back(); return { ok: true }; }
    const held = window.__athenaSeen?.[id - 1], el = held?.el;
    if (!el?.isConnected || !drawn(el)) return { ok: false, reason: "That is no longer on the page." };
    const is = describe(el);
    if (mark(is) !== held.mark || (want && want !== held.mark)) return { ok: false, reason: "That changed since she looked." };
    el.scrollIntoView({ block: "center", behavior: "instant" });
    if (kind === "filled") return { ok: true, fields: el.form ?? el.closest("form") ? filled(el.form ?? el.closest("form")) : [], mark: held.mark };
    if (kind === "press") {
      if (is.kind === "file") return { ok: false, reason: "She does not choose files to upload." };
      if (el.target && el.target !== "_self") el.target = "_self";
      el.focus({ preventScroll: true }); el.click();
      return { ok: true };
    }
    if (is.secret) return { ok: false, reason: "She never fills in this kind of field." };
    if (kind === "type" && is.kind === "field") {
      el.focus({ preventScroll: true });
      if (el.isContentEditable) el.textContent = text;
      else {
        const setter = Object.getOwnPropertyDescriptor(el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set;
        setter.call(el, text);
      }
      el.dispatchEvent(new InputEvent("input", { bubbles: true, data: text, inputType: "insertText" })); tell(el, "change");
      return value(el) ? { ok: true, value: value(el) } : { ok: false, reason: "The field did not take that value." };
    }
    if (kind === "choose" && is.kind === "choice") {
      const want = flat(text).toLowerCase(), options = [...el.options].filter(o => !o.disabled);
      const pick = options.find(o => flat(o.textContent).toLowerCase() === want) ?? options.find(o => flat(o.textContent).toLowerCase().includes(want));
      if (!want || !pick) return { ok: false, reason: "That choice is not in the list." };
      el.value = pick.value; pick.selected = true; tell(el, "input", "change");
      return { ok: true, value: value(el) };
    }
    if (kind === "enter" && is.kind === "field") {
      for (const name of ["keydown", "keypress", "keyup"]) {
        const event = new KeyboardEvent(name, { key: "Enter", code: "Enter", keyCode: 13, which: 13, bubbles: true, cancelable: true });
        if (!el.dispatchEvent(event) && name === "keydown") return { ok: true };
      }
      el.form?.requestSubmit();
      return { ok: true };
    }
    return { ok: false, reason: "That cannot be done with this control." };
  }
  try { return command.do === "look" ? look() : act(command); }
  catch (error) { return { ok: false, reason: String(error?.message ?? error).slice(0, 200) }; }
})
