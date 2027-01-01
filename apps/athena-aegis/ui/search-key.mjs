// SEARCH-KEY-1: the field in Settings for a search key of the owner's own.
//
// Her web search needs no key, but the service behind it turns programs away:
// on a real PC 10 of 11 searches in two test rounds (2026-12-23). The owner
// chose "A field for an own key". The key is handed to the native side once
// (src-tauri/src/search_key.rs) and never comes back: this page only learns
// whether one is kept and how many searches it has used. Without a key
// nothing changes.
//
// Read 2026-12-23 at tavily.com and docs.tavily.com: a key is free and
// begins with "tvly-".
import { KEY_SERVICE, searchKey } from "./search-service.mjs";
import { plainTrouble } from "./trouble.mjs";

const make = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
const plain = error => plainTrouble(error).replace(/^Error: /, "").slice(0, 300);
const whole = number => Number.isSafeInteger(number) && number >= 0;
// The service counts for ten minutes how often it is asked for this number.
const ASK_AGAIN = 10 * 60_000;

/** What the service says the key has used, in words, or "". */
export const usedWords = ({ used, limit } = {}) => !whole(used) ? ""
  : whole(limit) && limit > 0 ? `${used} of ${limit} searches used this month.` : `${used} searches used this month.`;

/**
 * @param box   the element in Settings that holds the block
 * @param host  {call(command, args), gate, now()}: the native side, the one
 *              search gate (ui/search-service.mjs) and a clock
 */
export function createSearchKey(box, host) {
  const now = host.now ?? (() => Date.now());
  let status = { linked: false, used: null, limit: null }, problem = "", asked = -Infinity, busy = false;
  const set = next => {
    const linked = next?.linked === true;
    status = { linked, used: linked && whole(next.used) ? next.used : linked ? status.used : null, limit: linked && whole(next.limit) ? next.limit : linked ? status.limit : null };
    searchKey.set(linked);
  };

  function render() {
    if (!box) return;
    const title = make("h3", "", "Your own search key"), note = make("small", "", `The key stays on this device. Her model and the chat never see it. With a key, the words of a search go to ${KEY_SERVICE}. If it does not answer, she searches as before.`);
    const trouble = make("p", "search-key-problem"); trouble.setAttribute("role", "alert");
    if (status.linked) {
      const said = problem || host.gate?.keyTrouble || "";
      trouble.textContent = said ? `${said} Until it works again she searches as before.` : "";
      const remove = make("button", "", "Remove key"); remove.type = "button"; remove.disabled = busy;
      remove.addEventListener("click", async () => {
        busy = true; render();
        try { await host.call("unlink"); set(null); problem = ""; host.gate?.keyChanged(); }
        catch (error) { problem = plain(error); }
        busy = false; render();
      });
      box.replaceChildren(title, make("p", "", `Her searches go to ${KEY_SERVICE} with your key.`), make("p", "search-key-count", usedWords(status)), trouble, remove, note);
      return;
    }
    const steps = make("ol", "search-key-steps"), form = make("form", "search-key-form"), label = make("label", "", "Search key"), input = make("input"), save = make("button", "primary", "Save key");
    steps.append(...["Open tavily.com in your browser and make a free account.", "Copy the key it shows you. It begins with tvly-.", "Paste it here and press Save key."].map(line => make("li", "", line)));
    Object.assign(input, { id: "search-key-input", type: "password", autocomplete: "off", spellcheck: false, maxLength: 200, required: true, disabled: busy });
    label.htmlFor = input.id; save.type = "submit"; save.disabled = busy;
    trouble.textContent = problem;
    form.append(label, input, save);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const key = input.value; input.value = "";
      busy = true; problem = ""; render();
      try { set(await host.call("link", { key })); asked = now(); host.gate?.keyChanged(); }
      catch (error) { problem = plain(error); }
      busy = false; render();
      if (!status.linked) box.querySelector("input")?.focus();
    });
    box.replaceChildren(title, make("p", "", `Her web search needs no key, but the free service behind it sometimes turns programs away. With a key of your own she searches through ${KEY_SERVICE}, a search service made for programs. ${KEY_SERVICE} gives out keys for free.`), steps, form, trouble, note);
  }

  return Object.freeze({
    get linked() { return status.linked; },
    /** At start: is a key kept? Asks nobody outside this device. */
    async start() { try { set(await host.call("status")); } catch { set(null); } render(); },
    /** The Settings page is open: the count from the service, at most every ten minutes. */
    async opened() {
      render();
      if (!status.linked || busy || now() - asked < ASK_AGAIN) return;
      asked = now();
      try { set(await host.call("usage")); problem = ""; } catch (error) { problem = plain(error); }
      render();
    },
    render,
  });
}
