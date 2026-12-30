/**
 * HOME-1: the "Home" view. Rooms with their things, or how to link Home
 * Assistant. What needs a yes shows its card here.
 */
import { stateWords } from "./home.mjs";

const ON = new Set(["on", "open", "opening", "unlocked", "playing", "cleaning", "heat", "cool", "heat_cool", "auto", "home"]);
const SIMPLE = { light: "Light", switch: "Plug", input_boolean: "Switch", fan: "Fan", media_player: "Player" };
const READ = new Set(["sensor", "binary_sensor", "person"]), WARN = new Set(["smoke", "gas", "carbon_monoxide", "moisture", "problem", "safety"]);
// HOME-LOOK-1: a sign for every thing, by what it is and, where that shows, how it stands. Lines on a 24 by 24 field.
const SIGNS = {
  light: "M9.5 18h5M10.5 21h3M9.5 15.2c0-1.6-3-2.8-3-6.2a5.5 5.5 0 0 1 11 0c0 3.4-3 4.6-3 6.2z", switch: "M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4", input_boolean: "M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7zM16 10.2a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6z",
  fan: "M12 10.4a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2zM12 10.4c-3-2.6-2.6-7.4.8-7.4 3 0 3.2 4 .6 8.2M13.4 12.8c3.7-1.3 7.7 1.4 6 4.3-1.5 2.6-5.1.8-7.4-3.5M10.6 12.9c-.7 3.9-5 5.9-6.7 3-1.5-2.6 1.9-4.8 6.7-4.7",
  media_player: "M4 5h16v11H4zM9 20h6M12 16v4", lock: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2", unlocked: "M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 0 1 6.8-1.2M12 14.5v2",
  cover: "M4 4h16M6 4v13M18 4v13M6 8.3h12M6 12.6h12M6 17h12M12 17v3", garage: "M3.5 20V9.5L12 4l8.5 5.5V20M7 20v-8h10v8M7 14.7h10M7 17.4h10",
  temperature: "M10 13.7V5.5a2 2 0 0 1 4 0v8.2a4 4 0 1 1-4 0zM12 9v7.5", humidity: "M12 3.5c3.2 4 5.5 6.8 5.5 10a5.5 5.5 0 0 1-11 0c0-3.2 2.3-6 5.5-10z", power: "M13 3 6 13.5h5L10.5 21 18 10.5h-5z", illuminance: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  air: "M3 9h10.5a2.5 2.5 0 1 0-2.4-3.2M3 13h15a2.5 2.5 0 1 1-2.4 3.2M3 17h7.5a2 2 0 1 1-1.9 2.6", door: "M4 20.5h16M6.5 20.5v-17h11v17M14 12v1", window: "M5 4h14v16H5zM12 4v16M5 12h14", motion: "M12 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 20.5c.4-4 3.2-6.5 7-6.5s6.6 2.5 7 6.5",
  warning: "M12 4 2.8 20h18.4zM12 10v4.5M12 17v.4", scene: "M12 3.5l2 6.5 6.5 2-6.5 2-2 6.5-2-6.5-6.5-2 6.5-2z", script: "M8 5v14l11-7z", vacuum: "M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM12 7.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM6.5 16.5h11", alarm_control_panel: "M12 3l7.5 2.8v5.7c0 4.5-3 7.9-7.5 9.5-4.5-1.6-7.5-5-7.5-9.5V5.8zM9 12l2.2 2.2L15.2 10", other: "M4.5 17a8.5 8.5 0 1 1 15 0M12 14l3.5-4.5",
  up: "M6 14.5l6-6 6 6", stop: "M8 8h8v8H8z", down: "M6 9.5l6 6 6-6",
};
const ALIKE = { climate: "temperature", person: "motion", energy: "power", carbon_dioxide: "air", pm25: "air", aqi: "air", garage_door: "garage", opening: "door", occupancy: "motion", presence: "motion" };
/** The name of the sign for a thing. */
export function signOf({ kind, state, class: what }) {
  const name = kind === "lock" || what === "lock" ? state === "unlocked" || kind === "binary_sensor" && state === "on" ? "unlocked" : "lock" : WARN.has(what) ? "warning" : READ.has(kind) && kind !== "person" || what === "garage" ? what : kind;
  return SIGNS[ALIKE[name] ?? name] ? ALIKE[name] ?? name : "other";
}
/** Rooms in two columns, about as tall as each other. It counts things and not what shows of them, so no room jumps across when a light goes on. */
export function twoColumns(rooms) {
  const tall = part => part.reduce((sum, [, inside]) => sum + 1.3 + inside.length, 0); let best = rooms.length, least = Infinity;
  for (let at = 1; at <= rooms.length; at++) { const gap = Math.abs(tall(rooms.slice(0, at)) - tall(rooms.slice(at))); if (gap < least) { least = gap; best = at; } }
  return [rooms.slice(0, best), rooms.slice(best)];
}
export function createHomeView(root, host) {
  const $ = name => root.querySelector(`[data-home="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const drawing = name => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", SIGNS[name]); svg.append(path); return svg; };
  const sign = (name, label, act) => { const node = button("", act, "home-sign"); node.append(drawing(name)); node.setAttribute("aria-label", label); node.title = label; return node; };
  // Names from the owner's home and the states it reports stay as they are: a door that is "open" is no chess "opening" in German.
  const asIs = node => { node.translate = false; return node; };
  const status = $("status"), body = $("body"), home = () => host.home();
  let drawn = "", timer = 0, moving = false;
  const say = (text, tone = "") => { status.textContent = text; status.dataset.tone = tone; };
  const act = async (thing, verb, value) => { say(""); say(await home().act([thing.id], verb, value)); drawn = ""; render(); };

  function renderLink() {
    const sheet = make("section", "jobs-sheet home-link"), form = make("form"), steps = make("ol", "addon-can"), problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    const field = (label, name, more) => { const box = make("label", "sites-field"), input = make("input"); Object.assign(input, { name, required: true, autocomplete: "off", spellcheck: false, ...more }); box.append(make("span", "", label), input); form.append(box); return input; };
    steps.append(...["Open Home Assistant and press your name at the bottom left.", "Open Security and scroll to “Long-lived access tokens”.", "Press “Create token”, name it Athena, and copy it here."].map(line => make("li", "", line)));
    const address = field("Address of your Home Assistant", "address", { value: "homeassistant.local:8123", maxLength: 300, inputMode: "url" }), token = field("Access token", "token", { type: "password", autocomplete: "new-password", maxLength: 2000 });
    const link = make("button", "jobs-main", "Link my home"), actions = make("div", "pulse-actions"); link.type = "submit"; actions.append(link); form.append(problem, actions);
    form.addEventListener("submit", async event => { event.preventDefault(); link.disabled = true; problem.textContent = ""; try { await home().link(address.value, token.value); token.value = ""; say("Your home is linked."); } catch (error) { problem.textContent = String(error?.message ?? error).replace(/^Error: /, ""); link.disabled = false; } });
    // HOME-FIRST-1: a picture and one sentence, then where to find the token beside where to put it.
    const hello = make("div", "home-hello"), art = make("img", "start-art"), pair = make("div", "home-pair"), where = make("div"); art.src = "./assets/start/home.webp"; art.alt = ""; art.decoding = "async";
    hello.append(art, make("h3", "", "Link your smart home"), make("p", "jobs-lead", "Athena works with Home Assistant, the free program that joins lights, locks, heating and more from any brand. She talks to it straight over your own network."));
    where.append(make("h4", "links-heading", "Where to find the token"), steps); pair.append(where, form);
    sheet.append(hello, pair, make("p", "pulse-note", "The token stays in Athena's settings on this device. Her model and the chat never see it. Unlocking a door or opening a garage always waits for your yes."));
    return sheet;
  }
  function slider(thing) {
    const input = make("input"); Object.assign(input, { type: "range", min: thing.kind === "light" ? 1 : 0, max: 100, value: thing.level ?? 0 }); input.setAttribute("aria-label", `${thing.name}, level`); input.style.setProperty("--level", `${input.value}%`);
    input.addEventListener("input", () => { moving = true; input.style.setProperty("--level", `${input.value}%`); }); input.addEventListener("change", () => { moving = false; void act(thing, "level", Number(input.value)); });
    return input;
  }
  function tile(thing) {
    const dead = ["unavailable", "unknown"].includes(thing.state), on = ON.has(thing.state), box = make("li", "home-tile"), mark = make("span", "home-mark"), words = make("div", "home-words"), row = make("div", "home-acts");
    box.dataset.on = String(on && !dead); box.dataset.kind = thing.kind; mark.append(drawing(signOf(thing))); words.append(asIs(make("strong", "", thing.name))); box.append(mark, words);
    if (dead) box.dataset.dead = "true";
    // What can only be read says it at the right, where the others have their button.
    if (READ.has(thing.kind) && !dead) { const value = asIs(make("span", "home-value", stateWords(thing))); box.dataset.warn = String(on && WARN.has(thing.class)); box.append(value); return box; }
    const target = thing.kind === "climate" && Number.isFinite(thing.target);
    // The wished-for warmth stands between its buttons already.
    if (!["scene", "script"].includes(thing.kind) || dead) words.append(asIs(make("small", "", target && !dead && on && Number.isFinite(thing.now) ? `${thing.now}° now` : stateWords(thing))));
    if (!dead) {
      if (SIMPLE[thing.kind]) { const flip = button("", () => act(thing, on || thing.kind === "media_player" && !["off", "standby"].includes(thing.state) ? "off" : "on"), "home-flip"), lit = on || thing.kind === "media_player" && !["off", "standby"].includes(thing.state); flip.setAttribute("role", "switch"); flip.setAttribute("aria-checked", String(lit)); flip.setAttribute("aria-label", thing.name); box.append(flip); if (thing.kind === "media_player" && lit) row.append(button(thing.state === "playing" ? "Pause" : "Play on", () => act(thing, thing.state === "playing" ? "pause" : "play")), button("Next", () => act(thing, "next"))); }
      else if (thing.kind === "lock") row.append(thing.state === "locked" ? button("Unlock", () => act(thing, "unlock")) : button("Lock", () => act(thing, "lock")));
      else if (thing.kind === "cover") row.append(sign("up", "Open", () => act(thing, "open")), sign("stop", "Stop", () => act(thing, "stop")), sign("down", "Close", () => act(thing, "close")));
      else if (target) { const step = /C/.test(thing.unit) ? .5 : 1, change = (label, by) => { const node = button(label, () => act(thing, "target", thing.target + by)); node.setAttribute("aria-label", `${thing.name}, ${by > 0 ? "warmer" : "cooler"}`); return node; }; row.append(change("−", -step), make("output", "", `${thing.target}°`), change("+", step)); }
      else if (["scene", "script"].includes(thing.kind)) row.append(button("Run", () => act(thing, "run")));
      else if (thing.kind === "vacuum") row.append(thing.state === "cleaning" ? button("Send home", () => act(thing, "off")) : button("Start", () => act(thing, "on")));
      else if (thing.kind === "alarm_control_panel" && thing.state === "disarmed") row.append(button("Turn on", () => act(thing, "arm")));
      if (row.children.length) { if (SIMPLE[thing.kind]) row.classList.add("home-below"); box.append(row); }
      if (thing.dims && (on || thing.kind === "cover")) box.append(slider(thing));
    }
    return box;
  }
  function renderCard(card) {
    const box = make("section", "sites-card"), actions = make("div", "pulse-actions"); box.setAttribute("role", "alertdialog"); box.setAttribute("aria-label", card.title);
    actions.append(button("Yes, do it", () => home().answer(true), "jobs-main"), button("No", () => home().answer(false))); box.append(make("h4", "", card.title), make("p", "", card.reason), actions); return box;
  }
  function renderHome() {
    const sheet = make("section", "jobs-sheet home-sheet"), rooms = new Map(), all = home().things;
    for (const thing of all) { const room = thing.room || (["scene", "script"].includes(thing.kind) ? "Scenes" : thing.kind === "person" ? "People" : "Everything else"); if (!rooms.has(room)) rooms.set(room, []); rooms.get(room).push(thing); }
    if (home().card) sheet.append(renderCard(home().card));
    if (home().problem) sheet.append(make("p", "jobs-flag", home().problem));
    const last = ["Scenes", "People", "Everything else"], order = ["light", "climate", "cover", "lock"], rank = thing => (order.indexOf(thing.kind) + 1 || 9) + (["sensor", "binary_sensor"].includes(thing.kind) ? 5 : 0);
    const card = ([room, inside]) => {
      const box = make("section", "home-card"), lit = inside.filter(thing => thing.kind === "light" && thing.state === "on"), head = make("header", "home-room"), list = make("ul", "home-tiles"); head.append(last.includes(room) ? make("h3", "", room) : asIs(make("h3", "", room)));
      if (lit.length) head.append(button(lit.length > 1 ? `Turn off ${lit.length} lights` : "Turn off the light", async () => { say(await home().act(lit.map(thing => thing.id), "off")); }));
      list.append(...inside.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).map(tile)); box.append(head, list); return box;
    };
    const floor = make("div", "home-floor"); floor.append(...twoColumns([...rooms].sort((a, b) => last.indexOf(a[0]) - last.indexOf(b[0]) || a[0].localeCompare(b[0]))).filter(part => part.length).map(part => { const column = make("div", "home-column"); column.append(...part.map(card)); return column; }));
    sheet.append(floor);
    if (!all.length && !home().problem) sheet.append(make("p", "jobs-lead", "Home Assistant has nothing to show yet. Add your lights and devices there first."));
    const unlink = button("Unlink", async () => { if (!unlink.dataset.sure) { unlink.dataset.sure = "yes"; unlink.textContent = "Unlink and forget the token?"; return; } try { await home().unlink(); say("Your home is no longer linked."); } catch (error) { say(String(error), "error"); } }), foot = make("footer", "home-foot"); foot.append(make("p", "links-place", `${home().status.address}${home().status.at_home ? ", in your own network" : ", over the internet"}`), unlink); sheet.append(foot); return sheet;
  }
  function render() {
    if (!root.open) return;
    const key = JSON.stringify([home().status, home().things, home().problem, home().card]); if (key === drawn || moving) return;
    const asked = home().card && !body.querySelector(".sites-card"), at = body.contains(document.activeElement) ? [...body.querySelectorAll("button,input")].indexOf(document.activeElement) : -1, linking = !home().status.linked && body.querySelector(".home-link"); drawn = key;
    if (linking) return;
    const fresh = Boolean(body.querySelector(".home-link")) || !home().status.linked, top = fresh ? 0 : body.scrollTop; body.replaceChildren(home().status.linked ? renderHome() : renderLink()); body.scrollTop = asked ? 0 : top;
    if (asked) body.querySelector(".sites-card button").focus({ preventScroll: true }); else if (at >= 0) ((fresh ? null : body.querySelectorAll("button,input")[at]) ?? body).focus({ preventScroll: true });
  }
  function open() {
    if (!root.open) root.showModal(); drawn = ""; say(host.available() ? "" : "Your home can be linked in the Athena app."); render(); body.focus({ preventScroll: true });
    if (host.available()) void home().start().catch(error => say(String(error?.message ?? error), "error"));
    clearInterval(timer); timer = setInterval(() => { if (home().status.linked && !home().busy && !document.hidden) void home().look(); }, 5000);
  }
  const close = () => { if (root.open) root.close(); };
  root.addEventListener("close", () => { clearInterval(timer); home().answer(false); drawn = ""; moving = false; });
  $("close").addEventListener("click", close);
  return Object.freeze({ open, close, render, get isOpen() { return root.open; } });
}
