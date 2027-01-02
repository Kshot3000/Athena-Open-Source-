/**
 * ADDON-1: the "Add-ons" view. The list to pick from, what one may do before
 * it is added, and the running add-on itself. Layout is jobs.css.
 */
import { dressSign } from "./signs.mjs";
import { abilitySigns, addonAddress, addonSign, newer, wantsMore } from "./addons.mjs";
import { createSandbox, keepInSight } from "./workshop-sandbox.mjs";
import { seatForm, startPage } from "./start-page.mjs";
import { plainTrouble } from "./trouble.mjs";
import { lossWords } from "./now-reach.mjs";

export function createAddonsView(root, host) {
  const $ = name => root.querySelector(`[data-addons="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "topic", "file", "status", "list", "body", "close"].map(name => [name, $(name)]));
  let selected = null, offer = null, box = null, fit = null, session = null, drawn = "";
  const all = () => host.addons(), say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const sign = (name, className = "") => dressSign(make("span", `start-glyph ${className}`.trim()), name);
  const by = ({ kind, author }) => `${kind === "skill" ? "Skill" : "Screen"} by ${author}`;
  /** Its sign, its name and who made it, side by side. */
  function head(addon, title) { const node = make("header", "addon-head"), words = make("div"); words.append(make("h3", "", title), make("p", "addon-by", by(addon))); node.append(sign(addonSign(addon), "addon-sign"), words); return node; }
  const wrong = (error, site) => say(lossWords(error, site), "error");
  /** What came of looking online stands right under its button: on a phone the line at the top is out of sight there. */
  const tell = (text, tone = "") => { const line = ui.body.querySelector(".addon-told"); if (!line) return say(text, tone); line.textContent = text; line.dataset.tone = tone; line.scrollIntoView({ block: "nearest" }); };
  const endRun = () => { session?.close(); fit?.close(); box?.close(); session = box = fit = null; };

  function renderList() {
    root.dataset.any = String(all().installed.length > 0);
    ui.list.replaceChildren(...all().installed.map(addon => {
      const row = make("li"), pick = button("", () => select(addon.id), "jobs-pick"), words = make("span");
      pick.setAttribute("aria-pressed", String(addon.id === selected));
      words.append(make("strong", "", addon.name), make("small", "", all().updateFor(addon) ? "Update available" : addon.kind === "skill" ? "Skill" : "Screen"));
      pick.append(sign(addonSign(addon)), words); row.append(pick); return row;
    }));
  }
  function abilities(addon) { const list = make("ul", "addon-can"); list.append(...abilitySigns(addon).map(([name, line]) => { const row = make("li"); row.append(sign(name), make("span", "", line)); return row; })); return list; }

  function renderOffer() {
    const { addon, from, file } = offer, old = all().find(addon.id), box = make("section", "jobs-sheet addon-sheet"), actions = make("div", "pulse-actions"), problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    box.append(head(addon, old ? `Update ${addon.name}?` : `Add ${addon.name}?`), make("p", "jobs-lead", addon.about));
    if (old && !newer(addon.version, old.version) && old.file !== file) box.append(make("p", "jobs-flag", "This is not newer than the one you have."));
    if (old && wantsMore(old, addon)) box.append(make("p", "jobs-flag", "It wants to do more than the one you have."));
    if (from !== "Athena's list") box.append(make("p", "jobs-flag", "Nobody has reviewed this one for Athena's list. The closed box holds either way."));
    box.append(make("h4", "links-heading", "What it can do"), abilities(addon));
    if (addon.kind === "skill") box.append(make("h4", "links-heading", "Its instructions"), make("pre", "links-command", addon.source));
    actions.append(button(old ? "Update it" : "Add it", () => { try { const made = all().add(offer); offer = null; say(`${made.name} is ${old ? "updated" : "added"}.`); select(made.id); } catch (error) { problem.textContent = plainTrouble(error); } }, "jobs-main"), button("Not now", () => { offer = null; select(old?.id ?? null); }));
    box.append(problem, actions, make("p", "links-place", old ? `Version ${addon.version}, you have ${old.version}. License ${addon.license}. From ${from}` : `Version ${addon.version}. License ${addon.license}. From ${from}`)); return box;
  }
  function renderOne(addon) {
    const view = addon.kind === "view", sheet = make("section", `jobs-sheet ${view ? "shop-sheet" : "addon-sheet"}`), actions = make("div", "pulse-actions"), update = all().updateFor(addon);
    sheet.append(head(addon, addon.name), make("p", "jobs-lead", addon.about));
    if (view) sheet.append(make("div", "shop-stage addon-stage"));
    else {
      const form = make("form", "addon-use"), text = make("textarea"), use = make("button", "jobs-main", "Use it in the chat"); text.rows = 5; text.maxLength = 6000; text.placeholder = "Paste or type what it should work on"; text.setAttribute("aria-label", text.placeholder); use.type = "submit";
      form.append(text, use); form.addEventListener("submit", event => { event.preventDefault(); const refused = host.useSkill(addon, text.value.trim()); if (refused) say(refused, "error"); else close(); });
      sheet.append(form, make("p", "pulse-note", `Or say “use ${addon.name} on” and the text.`));
    }
    if (update) actions.append(button(`Update to ${update.version}`, () => propose(() => all().fromList(update)), "jobs-main"));
    if (view) actions.append(button("Start over", () => run(addon)));
    const remove = button("Remove", () => { if (!remove.dataset.sure) { remove.dataset.sure = "yes"; remove.textContent = view ? "Remove it and what it saved?" : "Remove it?"; return; } endRun(); try { all().remove(addon.id); say(`${addon.name} is removed.`); select(null); } catch (error) { wrong(error); } });
    actions.append(remove);
    const can = [make("h4", "links-heading", "What it can do"), abilities(addon)];
    // Under a screen its buttons stay close to it; a skill has only Remove, which comes last.
    sheet.append(...view ? [actions, ...can] : [...can, actions], make("p", "links-place", `Version ${addon.version}. License ${addon.license}. From ${addon.from}`));
    return sheet;
  }
  function run(addon) {
    endRun(); const stage = ui.body.querySelector(".addon-stage"); if (!stage) return;
    const mine = session = all().session(addon);
    const own = box = createSandbox(stage, { address: host.address, on: async event => {
      fit?.hear(event);
      if (event.is === "leave") { ui.body.focus({ preventScroll: true }); return; }
      if (event.is === "data") all().keepData(addon.id, event.data);
      else if (event.is === "wish") { const answer = await mine.wish(event.kind, event.value); if (answer && box === own) own.answer(event, answer); }
      else if (event.is === "file") { const save = button(`Save ${event.file.name}`, async () => { save.remove(); try { const saved = await host.save(event.file.name, event.file.bytes); if (saved) say(`Saved ${saved}.`); } catch (error) { wrong(error); } }, "shop-offer"); ui.body.querySelector(".shop-offer")?.remove(); stage.after(save); }
      else if (event.is === "error") say(`${addon.name} had a problem: ${event.text}`, "error");
    } });
    own.frame.title = addon.name;
    fit = keepInSight(own, stage); own.show(addon.source, addon.data, { ask: addon.uses.mind, get: addon.uses.web.length > 0 });
  }
  function renderStore() {
    const actions = make("div", "pulse-actions"), look = button(all().online ? "Look again" : "Look for new ones online", async () => { look.disabled = true; say(""); tell("Reading the public list"); try { await all().browse(true); drawn = ""; render(); tell("This is the newest list."); } catch (error) { tell(lossWords(error), "error"); look.disabled = false; } }), told = make("p", "addon-told"); told.setAttribute("role", "status");
    actions.append(look, button("Add a file", () => ui.file.click()));
    return startPage(root.ownerDocument, { picture: "addons", title: "Add-ons people have made", words: "New screens and skills for Athena, free. You see what each one can do before you add it, and it runs in a closed box.",
      ideas: all().catalog.map(entry => {
        const have = all().find(entry.id), newer = have && all().updateFor(have);
        return { title: entry.name, line: entry.about, icon: addonSign(entry), tag: have ? newer ? `Update to ${entry.version}` : "Added" : by(entry), act: () => have && !newer ? select(entry.id) : propose(() => all().fromList(entry)) };
      }), more: [actions, told, make("p", "pulse-note", "Looking online reads the list from the project's page on GitHub. To make your own, build an app in the Workshop and press “Share as an add-on”.")] });
  }
  async function propose(find, site = "") {
    say("");
    try { const found = await find(); offer = found; drawn = ""; root.dataset.picked = "true"; render(); ui.body.scrollTop = 0; ui.body.focus({ preventScroll: true }); } catch (error) { wrong(error, site); }
  }
  function render() {
    if (!root.open) return;
    renderList();
    const addon = all().find(selected), key = JSON.stringify(offer ? ["offer", offer.addon.id, offer.addon.version] : addon ? [addon.id, addon.version, all().updateFor(addon)?.version] : ["store", all().online, all().catalog.length, all().installed.map(each => each.id + each.version)]);
    if (key === drawn) return;
    drawn = key; endRun();
    const page = offer ? renderOffer() : addon ? renderOne(addon) : renderStore();
    // The field may stand in the page that goes: whoever is writing in it goes on.
    const field = ui.form.contains(document.activeElement) ? document.activeElement : null;
    ui.body.replaceChildren(page); seatForm(ui.form, root.querySelector(".pulse-bar"), page); field?.focus({ preventScroll: true });
    if (addon && !offer && addon.kind === "view") run(addon);
  }
  function select(id) { offer = null; selected = id; drawn = ""; root.dataset.picked = String(!!id); ui.body.scrollTop = 0; render(); }
  function open(id) {
    if (!root.open) root.showModal();
    say(""); select(id ?? null);
    if (!all().catalog.length) all().browse().catch(error => wrong(error));
    if (selected) ui.body.focus({ preventScroll: true }); else ui.topic.focus();
  }
  const close = () => { if (root.open) root.close(); };
  root.addEventListener("close", () => { endRun(); drawn = ""; });
  ui.form.addEventListener("submit", event => {
    event.preventDefault(); const typed = ui.topic.value.trim(); if (!typed) return;
    if (!addonAddress(typed)) return say("Paste the https address of an add-on file. It ends in .html or .md.", "error");
    ui.topic.value = ""; void propose(() => all().fromAddress(typed), new URL(typed).hostname);
  });
  ui.file.addEventListener("change", () => { const file = ui.file.files[0]; ui.file.value = ""; if (file) void propose(async () => { if (file.size > 200_000) throw new Error("That file is over 200 KB, the most an add-on can be."); const text = await file.text(); return { addon: all().check(text), file: text, from: "a file on this device" }; }); });
  ui.close.addEventListener("click", close);
  $("back").addEventListener("click", () => select(null)); $("new").addEventListener("click", () => select(null));
  return Object.freeze({ open, close, render, get isOpen() { return root.open; } });
}
