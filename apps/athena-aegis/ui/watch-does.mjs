/**
 * WATCH-TALK-1: starts a watch from the chat, and answers about the pages she
 * watches. watch-real.mjs reads the sentence, watch-runner.mjs opens the page.
 * Everything said here comes from what was really read or kept. The page's own
 * words stay on the Page watch screen: only its title, its prices and whether
 * it is in stock are told. Read with quick-answers.mjs.
 */
import { lossWords } from "./now-reach.mjs";
import { WATCH_LIMITS, inKind, inStock, nameOf, newsWords, pathOf, pricesOn, siteOf } from "./watch-source.mjs";
import { addressIn, watchReal } from "./watch-real.mjs";

/* asked in English only */
const OFTEN = { hour: "every hour", six: "every 6 hours", day: "once a day" }, STEPS = ["hour", "six", "day"], RUNS = "while Athena is running";
const joined = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`;
/** What went wrong, as a whole sentence. */
const trouble = (error, site) => lossWords(error, site).replace(/([^.!?])$/, "$1.");
/** "under $50", "any lower price": what she waits for, as the end of "I tell you when ...". */
export function untilWords(watch) {
  if (watch.kind === "price") return watch.below ? `it is ${inKind(watch.said, watch.below)} or less` : watch.above ? `it is ${inKind(watch.said, watch.above)} or more` : watch.move === "up" ? "it goes up" : watch.move === "any" ? "it changes" : "it goes down";
  if (watch.kind === "stock") return "it is in stock";
  if (watch.kind === "says") return `the page says “${watch.words}”`;
  return "something on the page changes";
}
const stands = watch => watch.kind === "price" ? `It costs ${watch.said} now` : watch.kind === "stock" ? watch.stock ? "It is in stock now" : "It is not in stock now" : watch.kind === "says" ? watch.had ? "The words are there now" : "The words are not there yet" : "";

/**
 * @param {{ answerLocally: Function, runner: any, view: any, page: (url: string) => any, when: (date: Date) => string, finish: (message: any, words: string) => void, phone: boolean, permissions?: () => any }} app
 */
export function watchTalking(app) {
  const { answerLocally, runner, view } = app, lately = new WeakMap(); let form = false;
  const choose = (page, wish) => { form = true; view.choose(page, wish); }, chosen = id => { if (form || view.isOpen) view.chosen(id); form = false; }, find = id => runner.watches.find(watch => watch.id === id), called = watch => `“${watch.name}”`;

  /** @returns true when it was answered, or null */
  function hear(content, said, t, options) {
    const last = t.messages.at(-1), near = last?.role === "assistant" && last.source === "watch", kept = near ? lately.get(last) ?? {} : {};
    // The address may have been named a few sentences before: "read shop.example/pan", then "tell me when the price drops".
    const before = t.messages.slice(-8).filter(message => message.role === "user").map(message => addressIn(message.content)).filter(Boolean).at(-1) ?? "";
    const at = { near, watches: runner.watches, about: last?.watch ?? kept.id ?? "", asking: kept.asking ?? null, choosing: kept.choosing ?? null, which: kept.which ?? null, sure: kept.sure ?? null, before };
    const wish = watchReal(content, at) ?? (said !== content ? watchReal(said, at) : null); if (!wish || wish.do === "none") return null;
    return does(wish, content, t, options, kept);
  }
  function does(wish, content, t, options, kept) {
    const tell = (words, keep = {}) => { answerLocally(t, content, words, "watch", options); const message = t.messages.at(-1); if (keep.id && find(keep.id)) message.watch = keep.id; lately.set(message, keep); return true; };
    /** Says what she is doing, then puts the answer in its place. */
    const later = (words, work) => {
      answerLocally(t, content, words, "watch", { ...options, silent: true }); const message = t.messages.at(-1); lately.set(message, {});
      void work().catch(error => ({ words: `That did not work: ${trouble(error)}` })).then(({ words, keep = {} }) => { if (keep.id && find(keep.id)) message.watch = keep.id; lately.set(message, keep); app.finish(message, words); });
      return true;
    };
    const start = (address, want, name) => later(`I'm reading the page on ${siteOf(address)}.`, async () => {
      let page; try { page = await runner.see(address); } catch (error) { return { words: `${trouble(error, siteOf(address))} So I am not watching it. Say it again with the address when you want me to try once more.` }; }
      return settle(page, { ...want, address }, name);
    });
    // Two or more could be meant: she asks, and does it after the next sentence.
    const which = (ids, then) => tell(`Which one: ${joined(ids.map(id => called(find(id))))}?${["stop", "drop"].includes(then.do) ? " Or say “all of them”." : ""}`, { which: { ids, then } });
    const many = wish.ids ? wish.ids.filter(find) : null, watch = find(wish.id);
    const needs = ["stop", "drop", "go", "every", "limit", "often", "when", "look", "changes", "past", "open", "bought"];
    if (needs.includes(wish.do) && !watch && !(many && (many.length < 2 || ["stop", "drop", "look"].includes(wish.do) && many.length === runner.watches.length))) {
      const ids = many ?? runner.watches.map(each => each.id);
      if (!ids.length) return tell(kept.choosing ? "I'm not watching it yet. Say what to wait for, such as “a lower price” or “any change”." : "I'm not watching any page right now. Give me an address and say what to wait for, such as “tell me when the price drops”.", kept);
      if (ids.length > 1) { if (wish.do === "look") return list(ids); return which(ids, wish); }
    }
    const one = watch ?? find(many?.[0]);
    const again = (watch, set) => ({ id: watch.id, was: { id: watch.id, set } });
    switch (wish.do) {
      case "start": return start(wish.address, wish.wish, wish.called);
      case "ask": {
        const thing = wish.called ? `“${wish.called}”` : "it", lead = wish.market ? "I don't follow markets by myself, only pages on the web, once an hour at most. " : "I can do that for a page on the web. ";
        if (kept.asking) return tell(`All right, ${wish.wish.kind === "price" ? `when ${untilAsked(wish.wish)}` : wish.wish.kind === "stock" ? "when it can be had" : wish.wish.kind === "says" ? `when it says “${wish.wish.words}”` : "when something changes"}. Now paste the address of the page.`, { asking: { wish: wish.wish, called: wish.called } });
        return tell(`${lead}Paste the address of a page that shows ${wish.wish.kind === "price" ? wish.called ? `the price of ${thing}` : "the price" : thing}, and I tell you when ${wish.wish.kind === "price" ? untilAsked(wish.wish) : wish.wish.kind === "stock" ? "it can be had" : wish.wish.kind === "says" ? `it says “${wish.wish.words}”` : "something on it changes"}.`, { asking: { wish: wish.wish, called: wish.called } });
      }
      case "link": return tell(app.phone ? "Open the page in your browser, tap Share or the three dots, then Copy link. Hold your finger on the line down here and paste it." : "Open the page in your browser and click the line at the very top, where the address stands. Press Ctrl and C, come back here, and press Ctrl and V.", kept);
      case "shop": return tell(`I need the address of the one page with it on, not only the shop. Open it in your browser, copy the address and paste it here.`, kept);
      case "no": return tell(kept.choosing || kept.asking ? "All right, I watch nothing new." : "All right, everything stays as it is.", kept.sure ? { id: kept.sure.id } : {}) && (kept.choosing && chosen(null), true);
      case "yes": return does(kept.sure, content, t, options, kept);
      case "these": return does({ ...kept.which.then, ...(kept.which.then.do === "drop" && wish.ids.length > 1 && { do: "clear" }), id: wish.ids.length === 1 ? wish.ids[0] : "", ids: wish.ids }, content, t, options, kept);
      case "pick": return later("One moment.", async () => settle(kept.choosing.page, { ...kept.choosing.wish, pick: wish.pick }, kept.choosing.called));
      case "choose": {
        const before = kept.choosing.wish, next = wish.wish.said ? { ...wish.wish, address: before.address, every: wish.wish.every ?? before.every, pick: before.pick } : { ...before, ...(wish.wish.every ? { every: wish.wish.every } : { said: true }) };
        return later("One moment.", async () => settle(kept.choosing.page, next, kept.choosing.called));
      }
      case "list": return list(runner.watches.map(each => each.id));
      case "most": return tell(`${WATCH_LIMITS.watches} pages at most. Right now it is ${runner.watches.length || "none"}.`, kept.id ? { id: kept.id } : {});
      case "closed": return tell(app.phone ? "Only while Athena is running. When she is closed or the phone puts her to sleep, nobody looks. I catch up as soon as you open me again." : "Only while Athena is running. When she is closed or the PC is off or asleep, nobody looks, and I catch up as soon as I run again. In Settings, “Stay ready when the window closes” keeps me going by the clock on your taskbar.", kept);
      case "tell": return tell("I say it here in the chat, and with a notice on your screen when Athena is in the background. I send no email and no text message.", kept);
      case "buy": return tell("No, I only tell you. Buying stays with you, and so does your card. When there is news, “open the page” takes you right there.", kept);
      case "private": return tell("The site sees a visit like any other, and nothing about you. I open only this one address. What I read stays on this device.", kept);
      case "view": view.open(wish.id || undefined); return tell(`Page watch is open.`, wish.id ? { id: wish.id } : {});
      case "stop": {
        const all = (watch ? [watch] : many.map(find)).filter(each => each.state === "on"); if (wish.unsure && one) return tell(`I don't watch “${wish.unsure.slice(0, 60)}”, only ${called(one)}. Should I stop that?`, { sure: { do: "stop", id: one.id } });
        if (!all.length) return tell(one && !many?.[1] ? `I stopped watching ${called(one)} before already.` : "I stopped watching them before already.", one ? { id: one.id } : {});
        for (const each of all) runner.pause(each.id, true); return tell(all.length > 1 ? `I stopped watching all ${all.length} pages. Say “keep watching” with the name of one and I go on with it.` : `I stopped watching ${called(all[0])}. Say “keep watching it” and I go on.`, all.length > 1 ? {} : { id: all[0].id });
      }
      case "go": {
        if (one.state === "on") return tell(`I am watching ${called(one)}, ${OFTEN[one.every]}, ${RUNS}.`, { id: one.id });
        runner.pause(one.id, false); return tell(`I'm watching ${called(one)} again, ${OFTEN[one.every]}.`, { id: one.id });
      }
      case "drop": {
        const all = watch ? [watch] : many.map(find); if (all.length > 1) return tell(`Take all ${all.length} pages off? Say “stop all of them” and I only pause them.`, { sure: { do: "clear", ids: all.map(each => each.id) } });
        const gone = all[0], at = runner.watches.indexOf(gone); runner.remove(gone.id); return tell(`${called(gone)} is off the list, and I watch it no more. Say “undo” if that was a mistake.`, { undo: [[gone, at]] });
      }
      case "clear": { const gone = runner.watches.map((each, i) => [each, i]).filter(([each]) => wish.ids.includes(each.id)); for (const [each] of gone) runner.remove(each.id); return tell(`All ${gone.length} are off the list. Say “undo” if that was a mistake.`, { undo: gone }); }
      case "undo": {
        if (kept.undo?.length) { const back = kept.undo.filter(([each, at]) => runner.putBack(each, at)); return tell(back.length > 1 ? `All ${back.length} are back.` : back.length ? `${called(back[0][0])} is back, and I watch it as before.` : "That is no longer possible.", back.length === 1 ? { id: back[0][0].id } : {}); }
        if (kept.was) { const now = find(kept.was.id); if (now) { runner.set(now.id, { below: 0, above: 0, move: "", ...kept.was.set }); return tell(`As it was before: I tell you when ${untilWords(now)}, and look ${OFTEN[now.every]}.`, { id: now.id }); } }
        const now = find(kept.id); if (now?.state === "paused") { runner.pause(now.id, false); return tell(`I'm watching ${called(now)} again, ${OFTEN[now.every]}.`, { id: now.id }); }
        return tell("There is nothing to put back.", kept.id ? { id: kept.id } : {});
      }
      case "bought": return tell(`Good. Shall I take ${called(one)} off the list?`, { sure: { do: "drop", id: one.id } });
      case "every": {
        const was = one.every, every = wish.step ? STEPS[Math.min(2, Math.max(0, STEPS.indexOf(was) + wish.step))] : wish.every, back = { id: one.id, set: same(one) };
        if (every === was && wish.step) return tell(wish.step < 0 ? "Once an hour is the most often I look." : "Once a day is the least I look.", { id: one.id });
        runner.set(one.id, { every }); const note = wish.near ? every === "hour" ? "Once an hour is the most often I look. " : every === "day" ? "Once a day is the least I look. " : "I look every hour, every 6 hours or once a day. " : wish.hour ? "I can't keep to an hour of the day. " : "";
        return tell(`${note}I look at ${called(one)} ${OFTEN[every]} ${every === was ? "already" : "now"}, ${RUNS}.`, { id: one.id, was: back });
      }
      case "often": return tell(`I look at ${called(one)} ${OFTEN[one.every]}, ${RUNS}.${one.state === "paused" ? " Right now it is paused." : ""}`, { id: one.id });
      case "when": {
        const next = new Date(Date.parse(one.looked) + { hour: 3_600_000, six: 21_600_000, day: 86_400_000 }[one.every]), off = runner.off(one);
        return tell(one.state === "paused" ? `${wish.still ? "No, " : ""}${called(one)} is paused. I last looked ${app.when(new Date(one.looked))}.${one.reason ? ` ${one.reason}` : " Say “keep watching it” and I go on."}` : `${wish.still ? `Yes, and I tell you when ${untilWords(one)}. ` : ""}I last looked at ${called(one)} ${app.when(new Date(one.looked))}. ${off || (next <= new Date() ? "I look again in a moment." : `The next look is ${app.when(next)}, if Athena is running then.`)}`, { id: one.id });
      }
      case "limit": return limit(one, wish.wish);
      case "changes": {
        if (!one.events.length) return tell(`Nothing has changed on ${called(one)} since I began to watch it.`, { id: one.id });
        const [news] = one.events; if (news.was) return tell(`The price went from ${news.was} to ${news.is}, seen ${app.when(new Date(news.at))}.`, { id: one.id });
        const more = Math.max(0, news.more ?? 0), count = news.added.length + news.removed.length + more; view.open(one.id); return tell(one.kind === "any" ? `${count === 1 ? "One line is" : `${count} lines are`} different, seen ${app.when(new Date(news.at))}. I opened the page where they stand, new and gone.` : `${newsWords(one, news)} I saw it ${app.when(new Date(news.at))}.`, { id: one.id });
      }
      case "past": {
        if (one.kind !== "price") return tell(`I follow no price on ${called(one)}. I tell you when ${untilWords(one)}.`, { id: one.id });
        const path = pathOf(one), low = path.reduce((a, b) => b.value <= a.value ? b : a), high = path.reduce((a, b) => b.value > a.value ? b : a);
        return tell(path.length < 2 ? `It has been ${one.said} all along, since ${app.when(new Date(path[0].at))}. I know no prices from before that.` : `The lowest I saw was ${low.said}, ${app.when(new Date(low.at))}, and the highest ${high.said}. It began at ${path[0].said} and is ${one.said} now. I know no prices from before I began to watch.`, { id: one.id });
      }
      case "open": tell(`Here is the page of ${called(one)}.`, { id: one.id }); void app.page(one.address); return true;
      case "look": return look(one);
      default: return null;
    }
    function list(ids) {
      if (!ids.length) return tell("I'm not watching any page yet. Paste an address and say what to wait for, such as “tell me when the price drops”, “when it's back in stock” or “when it changes”.");
      const rows = ids.map(find); if (rows.length === 1) { const [only] = rows; return tell(`One page: ${called(only)} on ${siteOf(only.address)}. ${only.state === "paused" ? "It is paused." : `${stands(only) ? `${stands(only)}, and ` : ""}${stands(only) ? "" : "I "}${stands(only) ? "I tell" : "tell"} you when ${untilWords(only)}.`} I last looked ${app.when(new Date(only.looked))}.`, { id: only.id }); }
      return tell(`I have an eye on ${rows.length} pages:\n\n${rows.map(each => `- **${each.name.replace(/[*_`[\]<>]/g, "")}** (${siteOf(each.address)}): ${each.state === "paused" ? "paused" : [each.kind === "price" ? `${each.said} now` : each.kind === "stock" ? each.stock ? "in stock" : "not in stock" : "", `I tell you when ${untilWords(each)}`].filter(Boolean).join(". ")}${each.unread ? ". Something is new" : ""}.`).join("\n")}`, {});
    }
    /** Another price, or another thing to wait for. */
    function limit(watch, want) {
      if (want.kind === "price" && watch.kind === "price") {
        const back = same(watch), sum = priceWish(want, watch.price), reached = over(sum, watch.price);
        if (reached) return tell(`It is ${watch.said} already, so there is nothing to wait for. Give me a ${sum.below ? "lower" : "higher"} price, or say “any lower price”. Until then I go on as before.`, { id: watch.id });
        runner.set(watch.id, { below: 0, above: 0, move: "", ...sum, ...(want.every && { every: want.every }) }); if (watch.state === "paused") runner.pause(watch.id, false); chosen(watch.id);
        return tell(`All right: I tell you when ${untilWords(watch)}. It is ${watch.said} now.`, again(watch, back));
      }
      return later(`I'm reading the page on ${siteOf(watch.address)} once more.`, async () => {
        let page; try { page = await runner.see(watch.address); } catch (error) { return { words: `${trouble(error, siteOf(watch.address))} So it stays as it was: I tell you when ${untilWords(watch)}.`, keep: { id: watch.id } }; }
        return settle(page, { ...want, address: watch.address, every: want.every ?? watch.every }, watch.called);
      });
    }
    function look(watch) {
      const since = app.when(new Date(watch.looked)), kind = watch.kind, kept = { id: watch.id };
      const asKept = why => tell(`${why} When I last looked, ${since}, ${kind === "price" ? `it was ${watch.said}` : kind === "stock" ? watch.stock ? "it was in stock" : "it was not in stock" : kind === "says" ? watch.had ? "the words were there" : "the words were not there" : watch.events.length ? `the last change was from ${app.when(new Date(watch.events[0].at))}` : "nothing had changed"}.`, kept);
      const off = runner.off(watch); if (off) return asKept(off); if (runner.looking) return asKept("I'm looking at a page at this moment, ask me again in a minute.");
      const was = { said: watch.said, value: watch.price, stock: watch.stock, had: watch.had }, paused = watch.state === "paused";
      return later(`I'm looking at ${called(watch)} now.`, async () => {
        const news = await runner.lookNow(watch.id, { quiet: true }), after = paused ? " It is paused otherwise: say “keep watching it” and I go on by myself." : "";
        if (watch.failed || watch.reason) return { words: `${watch.reason ? trouble(watch.reason, siteOf(watch.address)) : "I could not read the page."} ${kind === "price" ? `The last price I saw was ${was.said}, ${since}.` : `I last saw it ${since}.`}${after}`, keep: kept };
        let words;
        if (kind === "price") {
          const now = watch.price, gap = watch.below && now > watch.below ? ` That is still ${inKind(watch.said, Number((now - watch.below).toFixed(2)))} above your ${inKind(watch.said, watch.below)}.` : watch.below ? " That is what you wait for, or less." : "";
          words = now === was.value ? `No change: it is still ${watch.said}.${gap}` : `${now < was.value ? "Yes, it went down" : "It went up"}, from ${was.said} to ${watch.said}.${gap}`;
        } else if (kind === "stock") words = watch.stock ? news ? "Yes, it is in stock now." : "It is in stock." : "Not yet. The page says it is not in stock.";
        else if (kind === "says") words = watch.had ? `Yes, the page says “${watch.words}” now.` : `Not yet. “${watch.words}” is not on the page.`;
        else words = news ? "Yes, something on the page has changed. “What changed” shows it." : `No, nothing new since ${since}.`;
        return { words: words + after, keep: kept };
      });
    }
  }
  const same = watch => ({ every: watch.every, below: watch.below, above: watch.above ?? 0, move: watch.move ?? "" });
  /** "20 percent off", "$10 less", "at 50" as an amount, from the price as it is. */
  function priceWish(want, now) {
    const cents = value => Math.round(value * 100) / 100;
    if (want.off) return { below: cents(now * (1 - want.off / 100)) }; if (want.less) return now > want.less ? { below: cents(now - want.less) } : {}; if (want.at) return want.at > now ? { above: want.at } : { below: want.at };
    return want.below ? { below: want.below } : want.above ? { above: want.above } : want.move ? { move: want.move } : {};
  }
  const over = (sum, now) => sum.below ? now <= sum.below : sum.above ? now >= sum.above : false;
  const untilAsked = want => want.below || want.at ? `it is ${(want.below || want.at).toLocaleString("en-US")} or less` : want.above ? `it is ${want.above.toLocaleString("en-US")} or more` : want.off ? `it is ${want.off} percent lower` : want.less ? `it is ${want.less} lower` : want.move === "up" ? "it goes up" : want.move === "any" ? "it changes" : "it goes down";

  /** The page is read: now she watches it, or says what is missing. @returns {{ words: string, keep?: object }} */
  function settle(page, want, name = "") {
    const site = siteOf(page.url || want.address), title = `“${nameOf(page)}”`, prices = pricesOn(page), stock = inStock(page), old = runner.watches.find(watch => [page.url, want.address].includes(watch.address)); let note = "", choice = { kind: want.kind, every: want.every ?? old?.every ?? "six", words: want.words, pick: want.pick ?? 0, called: name };
    const ask = (words, more = {}) => ({ words, keep: { choosing: { page, wish: want, called: name, ...more } } });
    if (!want.said) {
      // Nothing was said about what to wait for. A shop's page has more than one thing, any other has only "it changed".
      if (page.offer?.price || stock !== null) { choose(page, { ...want, called: name }); return ask(`I read ${title} on ${site}.${page.offer?.price ? ` It costs ${prices[0].said} now.` : ""} What should I wait for? Say “a lower price”, “under” with an amount, “back in stock” or “any change”, or choose it on the page I opened.`); }
      choice.kind = "any";
    }
    if (choice.kind === "price") {
      if (!prices.length) { choice.kind = "any"; note = "I can read no price on this page, so I tell you about any change on it instead. "; }
      else if (!page.offer?.price && prices.length > 1 && want.pick === undefined) { const few = prices.slice(0, 5).map((each, pick) => ({ pick, value: each.value, said: each.said })); choose(page, { ...want, called: name }); return ask(`I see more than one price on ${title}: ${joined(few.map(each => each.said))}. Which one do you mean?`, { prices: few }); }
      else {
        const now = prices[choice.pick] ?? prices[0], sum = priceWish(want, now.value);
        if (over(sum, now.value)) return ask(`It is ${now.said} right now, so there is nothing to wait for: ${title} on ${site}. Say “any lower price” if I should watch it all the same.`);
        Object.assign(choice, sum);
      }
    }
    if (choice.kind === "stock") { if (stock === null) { choice.kind = "any"; note = "The page does not say whether it can be had, so I tell you about any change on it instead. "; } else if (stock) return ask(`The page says it is in stock right now: ${title} on ${site}. Say “a lower price” or “any change” if I should watch it all the same.`); }
    const got = old ? runner.swap(old.id, page, { ...choice, called: name || old.called }) : runner.add(page, choice); if (got.problem) return { words: got.problem };
    const { watch } = got; chosen(watch.id);
    if (watch.kind === "says" && watch.had) note = `The page says “${watch.words}” already. I tell you when it goes away and comes back. `;
    return { words: `${note}I'm watching ${called(watch)} on ${site}. ${stands(watch) && !note ? `${stands(watch)}, and I` : "I"} tell you when ${untilWords(watch)}. I look ${OFTEN[watch.every]}, ${RUNS}.`, keep: { id: watch.id } };
  }
  return Object.freeze({ hear });
}
/* for every language */

