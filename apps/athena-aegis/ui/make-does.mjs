/**
 * MAKE-REAL-1: does what was said over a poster, a greeting card, a QR code, a
 * wall calendar or a collage. make-real.mjs reads the sentences; the pages do
 * it. A page counts as spoken of while her last answer was about it, or while it
 * lies open and was spoken of a few turns back, so that one sentence she could
 * not place does not lose the ones after it. Read with quick-answers.mjs, after
 * the home screen. In English.
 */
import { bare, calendarReal, cardReal, cardStart, collageReal, notMade, posterReal, posterStart, qrReal, qrStart } from "./make-real.mjs";
import { makeFirst } from "./make-first.mjs";
import { parsePosterRequest } from "./poster-source.mjs";
import { parseWallcalRequest } from "./wallcal-source.mjs";
import { parseCollageRequest } from "./collage-source.mjs";
import { parseCardRequest } from "./cards-source.mjs";
import { parseCardNext, parsePosterNext, parseQrNext } from "./page-next.mjs";
import { collageNext } from "./paper-talk.mjs";
import { hideSecret, parseQrRequest, qrAnswer } from "./qr-source.mjs";

const NO = /^(?:no|no,? thanks?(?: you)?|nope|nah|not (?:now|that)|never ?mind|leave it)$/i, YES = /^(?:(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please|go ahead|do it|sounds good|why not|of course|perfect)[, ]*(?:please|do|do it|do that|go ahead|write it|add it|sure)?)$/i;
const PAGES = ["poster", "cards", "qr", "wallcal", "collage"], BACK = 8;

const KNOWS = { poster: parsePosterRequest, cards: parseCardRequest, qr: parseQrRequest, wallcal: parseWallcalRequest, collage: parseCollageRequest }, know = text => Object.values(KNOWS).some(read => read(text));
/** The page as it was before the last thing that was said. */
const BEFORE = /^(?:(?:go |change it |put it |switch )?back(?: to (?:the )?(?:one before|last one|old one|first one|other one|way it was|how it was))?|(?:i )?(?:like|liked|prefer(?:red)?) the (?:one before|other one|last one|old one|first one)(?: (?:better|more))?|the (?:one before|other one|last one|old one|first one) (?:was|looked) better|(?:use|show|give) (?:me )?the (?:one before|old one|previous one)|(?:no,? )?i liked it better before)$/i;
/** After an answer about something else, "in celsius", "at 3" and "she likes tea" belong to that, unless they name the page or do something to it. */
const LOOSE = /^(?:(?:and|or|but|so|then|no|yes|actually),? )*(?:(?:at|in|on|by|for|near|from|to|with|about|around|until|this|next|every|today|tomorrow|tonight|weekdays?|\d|\$|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)(?![\p{L}'])|(?:january|february|march|april|may|june|july|august|september|october|november|december) \d)|^\S+$/iu, TOLD = /^(?:he|she|they|we|there|my|our|it|i|his|her|their|the (?:kids|boys|girls|game|meeting|class|party))\b(?!.*\?$)/i;
const ABOUT = /\b(?:posters?|fl[iy]ers?|signs?|cards?|codes?|qr|calendar|collage|invitations?|certificate|banner|page|title|heading|background|font|letters|photos?|pictures?|inside|front)\b|^(?:(?:can|could|would|will) you |please |now |and |also |ok(?:ay)?,? |actually,? )*(?:add|put|make|change|take|write|move|swap|turn|remove|erase|save|print|use|sign|title)\b/i;
const SAVES = /^(?:save|download|keep|export)(?: (?:it|that|this))?(?: (?:to|on|onto|in) (?:my|the|this) (?:phone|computer|pc|photos|pictures|tablet|laptop|device|desktop|downloads))?$/i;
/** @param {object} app what the app lends: the pages, how an answer is written down, and what it knows of the owner */
export function makeTalking(app) {
  const { $, answerLocally, awake, keepStep, views } = app, lately = new WeakMap(), qrHeld = new WeakMap(); let busy = false, stood = "";
  const tell = (t, content, words, source, options, keep = null) => { answerLocally(t, content, words, source, options); const last = t.messages.at(-1); if (keep) lately.set(last, keep); return last; };
  const asked = t => t.messages.filter(({ role }) => role === "user").slice(-6).map(({ content }) => content);

  /** The page that is meant: her last answer was about it, or it lies open and was spoken of a little while ago. */
  function page(t) {
    const last = t.messages.at(-1); if (PAGES.includes(last?.source)) return { name: last.source, near: true };
    const open = PAGES.find(name => $(name)?.open); return open && t.messages.slice(-BACK).some(({ source }) => source === open) ? { name: open, near: false } : null;
  }

  /** @returns true when it was answered, a sentence for the readers after this one, or null; or a promise of one of them */
  function hear(content, said, t, options, draft) {
    if (busy || content.length > 400) return null; const last = t.messages.at(-1), kept = lately.get(last) ?? {}, text = bare(content);
    if (kept.offer && NO.test(text)) { tell(t, content, "All right.", last.source, options); return true; }
    // "There's carbon monoxide in my house", while a poster is open: that comes first.
    const at = page(t); if (/^(?:poster|cards)$/.test(at?.name) && app.urgent(content) && !(at.name === "cards" && /^(?:he|she|they|my .{2,20}|dad|mom|grandma|grandpa) (?:broke|hurt|sprained|fell|had|got) /i.test(text))) return null; const first = start(content, t, options, draft); if (first !== null) return first;
    if (!at || !at.near && last?.role === "assistant" && last.source && !ABOUT.test(text) && (LOOSE.test(text) || /^(?:poster|cards)$/.test(at.name) && TOLD.test(text))) return null; return run(() => on(at, content, said, t, options, draft, kept));
  }
  async function run(work) { busy = true; try { return await work(); } finally { busy = false; } }

  // ---- the first wish ----
  function start(content, t, options, draft) {
    const last = t.messages.at(-1), before = asked(t).at(-1) ?? ""; let wish;
    if ((wish = qrStart(content, before))) return wish.ask ?? openQr(wish, content, t, options);
    if ((wish = cardStart(content, { last: last?.role === "assistant" && !PAGES.includes(last.source) ? last.content : "", asked: before }))) {
      if (wish.many) { views.cards.open({ kind: "love" }); return run(async () => { if (!await awake(views.cards, t, draft)) return true; views.cards.change({ title: "Happy Valentine's Day" }); views.cards.change({ words: "Happy Valentine's Day!\n\nI'm glad you're my friend." }); tell(t, content, `Here is one for all of them. ${wish.tail} What name goes under it?`, "cards", options, { many: true }); return true; }); }
      if (!wish.take) { const card = parseCardRequest(wish.ask); if (!card) return null; views.cards.open(card); tell(t, content, `Here is your card, with words inside. Change what you like, then save it to send, or print it and fold it.${wish.tail ?? ""}`, "cards", options); return true; }
      const words = String(last.content).split(/\n\s*\nSay /)[0].replace(/\*\*/g, "").replace(/^["“]|["”]$/g, "").trim(); if (words.length > 700 || !words) return null;
      views.cards.open(parseCardRequest(`make a${/^[aeiou]/.test(wish.kind) ? "n" : ""} ${/\b((?:\p{L}+ )?(?:birthday|anniversary|wedding|graduation|retirement|thank you|sympathy|get well|christmas|baby)) card\b/iu.exec(before)?.[1].replace(/^(?:an?|the|nice|my) /i, "") ?? "greeting"} card for ${/\bfor ((?:my|our) [\p{L}' -]{3,30})/iu.exec(before)?.[1] ?? "a friend"}`) ?? { kind: wish.kind }); return run(async () => { if (!await awake(views.cards, t, draft)) return true; views.cards.change({ words }); tell(t, content, "It is in the card now. Change what you like, then save it to send, or print it and fold it.", "cards", options); return true; });
    }
    if ((wish = posterStart(content))) { void views.poster.open({ design: wish.design, texts: Object.fromEntries(Object.entries(wish.texts).filter(([, text]) => text)) }); tell(t, content, wish.say, "poster", options, wish.award ? { award: wish.award } : null); return true; }
    const no = notMade(content); if (no) { tell(t, content, no, "", options); return true; }
    return know(content) ? null : begin(makeFirst(content, { before }), content, t, options, draft);
  }
  function begin(wish, content, t, options, draft) {
    if (!wish) return null; const open = (design, texts, say, keep = null) => { void views.poster.open({ design, texts }); tell(t, content, say, "poster", options, keep); return true; };
    if (wish.blank) return open("sign", {}, "Here is an empty sign. What should it say?", { says: true });
    if (wish.photo) return open("caption", {}, "Here is a page for your photo. Press “A photo” to choose it, and tell me what should be written on it.", { says: true });
    if (wish.school) { const last = { year: wish.school.year + 1, month: 6 }; views.wallcal.open({ start: wish.school, count: 12 }); tell(t, content, `Here it is, from August ${wish.school.year} to July ${last.year}. Say “start it in August ${last.year}” for the next school year, and tell me the days off.`, "wallcal", options); app.calendarSaid(t.messages.at(-1), views.wallcal.stands); return true; }
    if (wish.words) { views.cards.open(parseCardRequest(wish.ask)); return run(async () => { if (!await awake(views.cards, t, draft)) return true; views.cards.change({ words: wish.words }); tell(t, content, "Here is your card, with words inside. Change what you like, then save it to send, or print it and fold it.", "cards", options); return true; }); }
    if (KNOWS[wish.page](wish.ask)) return wish.ask; if (wish.plain && KNOWS[wish.page](wish.plain)) return wish.plain;
    return wish.event ? open("event", { title: wish.event.replace(/^\p{Ll}/u, letter => letter.toUpperCase()) }, "Here is a design for it. Tell me the day and the place, and I write them on it.") : null;
  }
  // A wifi password never stands in the chat, however it was said.
  const unsaid = (content, password = "") => password && content.includes(password) ? content.replaceAll(password, () => "••••••") : hideSecret(content);
  function openQr(wish, content, t, options) { if (wish.kind === "wifi") content = unsaid(content, wish.fields?.password); const half = wish.kind === "wifi" && wish.fields.name && !wish.fields.open && !wish.fields.password && !$("qr").querySelector('[data-qr-field="password"]')?.value, last = tell(t, content, wish.say ? wish.say : half ? `The network is “${wish.fields.name}”. Now the password: say “the password is …”. It stays out of this chat.` : qrAnswer(views.qr.stands?.kind === wish.kind && $("qr").open ? { ...wish, fields: { ...views.qr.stands.fields, ...wish.fields } } : wish), "qr", options); qrHeld.set(last, wish); app.qrSaid(last, wish); views.qr.open(wish); return true; }

  // ---- over a page ----
  async function on({ name, near }, content, said, t, options, draft, kept) {
    const view = { poster: views.poster, cards: views.cards, qr: views.qr, wallcal: views.wallcal, collage: views.collage }[name]; if (!await awake(view, t, draft)) return true;
    if (kept.offer && YES.test(bare(content)) && name === "wallcal") { tell(t, content, view.does(kept.offer), name, options); return true; }
    if (kept.offer && YES.test(bare(content))) return doCard(kept.offer, content, t, options);
    if (BEFORE.test(bare(content)) && /^(?:poster|cards|collage)$/.test(name)) return name === "poster" ? (tell(t, content, await view.change({ undo: true }) || "There is nothing to take back yet.", name, options), true) : name === "cards" ? stood ? (tell(t, content, view.back(stood), name, options), stood = "", true) : null : "undo that";
    if (SAVES.test(bare(content))) { if (name === "wallcal") return "save the calendar"; if (name === "cards") return doCard({ save: true }, content, t, options); if (name === "qr" && !view.stands.made) { const last = tell(t, content, `There is no code yet. ${view.stands.kind === "wifi" ? "It still needs the name of the network and its password." : view.stands.kind === "link" ? "Tell me the address it should open." : "Tell me first what it should hold."}`, name, options); app.qrSaid(last, view.stands); return true; } if (name === "qr") { $("qr").querySelector('[data-qr="save"]').click(); const last = tell(t, content, "I'm saving it as a picture.", name, options); app.qrSaid(last, view.stands); return true; } if (name === "collage") { tell(t, content, view.said({ do: "save" }), name, options); return true; } if (name === "poster") { tell(t, content, await view.change({ save: /phone|photos|pictures/i.test(content) ? "picture" : "pdf" }), name, options); return true; } }
    // She asked what the sign should say, and this is the answer.
    if (kept.says && name === "poster" && !posterReal(content, { ...view.stands ?? {} }) && !parsePosterNext(content, true) && !/\?\s*$|^(?:what|how|who|when|where|why|can|could|would|will|do|does|is|are|remind|set|play|open|search|call|tell|never ?mind|cancel|stop|close|i don't know|not sure|no|nothing)\b/i.test(bare(content)) && bare(content).length < 90) { const words = content.trim().replace(/[.\s]+$/, "").replace(/^(?:(?:just|maybe|like|something like) )+/i, "").replace(/^["“]|["”]$/g, ""); tell(t, content, await view.change({ set: { title: words.replace(/^\p{Ll}/u, letter => letter.toUpperCase()).replace(/\bi\b/g, "I") } }), name, options); return true; }
    if (name === "poster") {
      const wish = posterReal(content, { ...view.stands ?? {}, phone: app.phone(), award: kept.award }) ?? (near ? null : parsePosterNext(content, true)), more = kept.award ? { award: kept.award } : null; if (!wish) return null;
      if (wish.say) { tell(t, content, wish.say, name, options, more); return true; }
      // The first words on an empty page are what it says, whatever they are.
      if (wish.set && Object.keys(wish.set).join() === "more" && !view.stands?.texts?.title?.trim()) wish.set = { title: bare(content).replace(/^\p{Ll}/u, letter => letter.toUpperCase()) };
      const order = wish.words ? parsePosterNext(wish.words, true) : wish; if (!order) return null;
      const words = await view.change(order); if (!words) return null; tell(t, content, `${words}${wish.more ?? ""}`, name, options, more); return true;
    }
    if (name === "cards") {
      if (!view.stands) return null; const wish = cardReal(content, view.stands, { owner: app.owner(), many: kept.many }) ?? (near ? null : parseCardNext(content, true)); if (!wish) return null;
      if (wish.ask) return wish.ask; const more = kept.many ? { many: true } : null;
      if (wish.say) { tell(t, content, wish.say, name, options, wish.offer ? { offer: wish.offer } : more); return true; } return doCard(wish, content, t, options, more);
    }
    if (name === "qr") {
      const now = view.stands, wish = qrReal(content, now, asked(t)) ?? (near ? null : parseQrNext(content, { kind: now.kind, fields: now.fields })); if (!wish) return null;
      if (wish.say) { const last = tell(t, unsaid(content), wish.say, name, options); app.qrSaid(last, now); return true; }
      if (wish.paper) return onPaper(wish, content, t, options, now);
      if (wish.print) return "print it"; if (wish.secret) return null; return openQr(wish, content, t, options);
    }
    if (name === "wallcal") { const wish = calendarReal(content, view.stands); if (!wish) return null; if (wish.press) return wish.press; tell(t, content, wish.say ?? view.does(wish), name, options, wish.offer ? { offer: wish.offer } : null); app.calendarSaid(t.messages.at(-1), view.stands); return true; }
    const wish = collageReal(content, { count: view.count, waits: kept.waits }) ?? (near ? null : collageNext(content, view.look)); if (!wish) return null;
    if (wish.say) { tell(t, content, wish.say, name, options); return true; } if (wish.words) { const next = collageNext(wish.words, view.look); tell(t, content, next ? view.said(next) : "I don't have that color for behind them. Press one under “Behind the photos”.", name, options); return true; }
    if (wish.do === "side") { view.open({ side: true }); tell(t, content, view.count > 2 ? "With this many I lay them in rows. Say “another layout” for other ways." : view.count ? "They stand side by side now." : "They will stand side by side. Choose the photos first.", name, options); return true; }
    if (wish.do === "ask") { tell(t, content, view.count ? "What should it say?" : "Choose the photos first, then tell me the title.", name, options, { waits: !!view.count }); return true; }
    const words = view.said(wish); tell(t, content, wish.size ? `${words.replace(/ now\.$/, "")} now, ${wish.exact ? `just right for ${wish.size} inches` : `the nearest I have to ${wish.size} inches, so a little is cut off or stays white`}.` : words, name, options); return true;
  }
  function doCard(wish, content, t, options, more = null) {
    const was = views.cards.now, words = views.cards.change(wish); if (!words) return null; if (wish.also) views.cards.change(wish.also); tell(t, content, `${words}${wish.more && wish.print ? wish.more : ""}`, "cards", options, more);
    if (views.cards.now !== was) stood = was; if (views.cards.now !== was) keepStep(t, () => views.cards.back(was)); return true;
  }
  /** The code on a sign or a flyer: a poster with the code as its photo. */
  async function onPaper(wish, content, t, options, now) {
    const file = await views.qr.picture(); if (!file) { tell(t, content, "There is no code yet. Tell me first what it should open.", "qr", options); return true; }
    if (/card|invitation|menu|tent/.test(wish.paper)) { tell(t, content, "Say “save it”: the code is a picture then, and you can put it on anything. I can put it on a sign or a flyer for you: say “put it on a sign”.", "qr", options); return true; }
    const title = wish.says ? wish.says.replace(/^["“]|["”.]+$/g, "") : { wifi: "Free wifi", link: "Scan me", phone: "Call us", contact: "Save our number", text: "Scan me" }[now.kind];
    $("qr").close(); await views.poster.open({ design: "empty", texts: { title: title.replace(/^\p{Ll}/u, letter => letter.toUpperCase()) }, file, big: true });
    tell(t, content, "The code is on a page of its own now. Change the words as you like, then save it to print.", "poster", options); return true;
  }
  return { hear };
}
