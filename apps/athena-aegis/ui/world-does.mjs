/**
 * WORLD-TALK-1: does what world-talk.mjs has read. It keeps what the globe is
 * showing and what was listed last (`held`), so the next sentence can be about
 * it, also in the chat after World was closed. `w` lends it World's own parts.
 */
import { DAY, LAYER, LAYERS, ago } from "./world-feeds.mjs";
import { HERE } from "./world-asks.mjs";
import { capitalOf } from "./flash-facts.mjs";
import { knownCity } from "./world-cities.mjs";
import { spokenCountry } from "./world-places.mjs";
import { countryAt, distanceKm, kilometres, localTime, newsFrom, sunnySide, whereIs } from "./world-place.mjs";
import { placeZone, wideOf } from "./place-zones.mjs";
import { stationAnswer, stationOrbit } from "./station-pass.mjs";
import { parseWorldCommand } from "./world-brief.mjs";
import { comesWords, extremeOf, farWords, kindThere, plainOrder, worldTalk } from "./world-talk.mjs";

const upper = text => text.replace(/^\p{Ll}/u, letter => letter.toUpperCase());
const listed = names => new Intl.ListFormat("en").format(names);
const wall = offset => localTime(offset).replace(/^(\w+)(?: at|,)? (.+)$/, "$2 on $1");
const NEAR_KM = 500;
// What can be said without the globe: in the chat it stays in the chat.
const WORDS = new Set(["far", "time", "weather", "kind", "news", "comes", "pass", "speed"]);

export function worldDoes(w) {
  const { deps, layers } = w;
  const none = () => ({ chosen: null, place: null, list: [], at: 0, told: null, safe: [], before: [], newer: "", was: "" });
  let held = none();
  const over = point => { const { country, sea } = whereIs(w.shapes(), point); return country ? `in ${spokenCountry(country)}` : `over open water, nearest ${spokenCountry(sea.country)}`; };
  const around = () => {
    const riding = w.riding(), kept = held.chosen, now = kept && w.find(kept.id);
    return { landAt: point => { const { country, sea } = whereIs(w.shapes(), point); return country ?? (sea?.km < 300 ? sea.country : null); }, ...held, chosen: riding && w.chosen() ? { ...kept, ...w.chosen() } : now ? { ...kept, ...now } : kept, before: held.before.at(-1) ?? null, briefing: !!w.steer(), held: !!w.steer()?.held, now: w.now(), home: deps.home?.() ?? null, over,
      items: id => (layers.get(id)?.on ? layers.get(id).items : []), on: LAYERS.filter(l => layers.get(l.id).on).map(l => l.id) };
  };
  const placeOfEntity = spot => (spot.whole ? item => countryAt(w.shapes(), item.lat, item.lon) === spot.country : item => distanceKm(spot, item) < NEAR_KM);

  /** Words about a thing, and the thing itself beside them. */
  async function tell(say, { title = "", pick = "", at, fly = true } = {}) {
    const item = pick && w.find(pick);
    if (item) {
      // On a phone a card takes the place of her words, and here the words are the answer.
      const wide = w.wide();
      w.choose(wide ? item.id : null, { fly: false });
      Object.assign(held, { chosen: item, newer: "card" }, at === undefined ? {} : { at });
      if (fly && Number.isFinite(item.lat)) void w.sail({ lat: item.lat, lon: item.lon, height: 6_500_000 });
    } else if (!w.wide() && w.chosen()) w.choose(null);
    await w.answer(say, title || (item ? item.title : ""));
  }
  /** A place by name, as spotOf() gives it, or the words to say when there is none. */
  async function spotFor(name) {
    const spot = await w.spotOf(name);
    return spot ? { spot } : { say: name === HERE ? "I don't know where you are. Say the name of your town, or set your city in Right now." : spot === null ? `I could not find a place called ${name}.` : `I could not look up where ${name} is just now.` };
  }
  const look = (id, spot) => w.look(id, { latitude: spot.lat, longitude: spot.lon });
  const guess = spot => (spot?.guess ? ` I took ${spot.name} from your time zone; your own town may be a little off.` : "");
  async function clock(spot, name) {
    const date = new Date(), at = zone => `${new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", minute: "2-digit" }).format(date)} on ${new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long" }).format(date)}`, plain = name.replace(/^the /i, "");
    const wide = spot.whole || !spot.point ? wideOf(plain) : null;
    if (wide) return `That depends on where: ${wide.slice(0, 5).map(([where, zone]) => `${where} ${at(zone)}`).join("; ")}.`;
    const zone = spot.whole || spot.named ? placeZone(plain) : null;
    if (zone) return `It is ${at(zone)} in ${name}.`;
    const weather = await look("weather", spot).catch(() => undefined);
    return weather ? `It is ${wall(weather.offset)} ${spot.point ? "there" : `in ${name}`}.` : "I could not look up the time there just now.";
  }
  async function weatherAt(spot, name) {
    // The middle of a country is not where people are: its capital is.
    const capital = spot.whole ? capitalOf(spokenCountry(spot.country).replace(/^the /, "")) : null, city = capital && knownCity(capital.name), at = city ?? spot;
    const weather = await look("weather", at).catch(() => undefined);
    if (!weather) return "I could not reach the weather just now.";
    const sky = weather.sky ? `, with ${weather.sky.replace("foggy", "fog")}${/^(?:clear|mostly clear|partly cloudy|overcast)$/.test(weather.sky) ? " skies" : ""}` : "", warm = Math.round(weather.celsius), feet = Math.round(weather.celsius * 9 / 5 + 32);
    const where = city ? `In ${capital.name}, the capital of ${spokenCountry(spot.country)},` : spot.point || name === "there" ? "There" : `In ${name}`;
    return `${where} it is ${deps.fahrenheit() ? `${feet} degrees Fahrenheit or ${warm} Celsius` : `${warm} degrees Celsius or ${feet} Fahrenheit`}${sky}. It is ${wall(weather.offset)} there.`;
  }
  /** What is answered with words alone: { text, title, spot, pick }. */
  async function words(plan) {
    let { spot = null, name = "" } = plan, say = "";
    if (!spot && name) { ({ spot, say } = await spotFor(name)); if (!spot) return { text: say }; spot = { ...spot, named: !spot.whole }; }
    const called = spot?.point ? "there" : spot?.name ?? spot?.title ?? "";
    if (plan.do === "far") {
      const from = await spotFor(plan.from); if (!from.spot) return { text: from.say };
      return { text: farWords(called === "there" ? "it" : called, from.spot.name, spot, from.spot, { flying: plan.flying, wide: !!spot.whole || !!spot.wide, fahrenheit: deps.fahrenheit() }) + guess(from.spot), title: called === "there" ? "" : called };
    }
    if (plan.do === "time") return { text: await clock(spot, called), title: called, spot: name ? spot : null };
    if (plan.do === "weather") return { text: await weatherAt(spot, called), title: called, spot: name ? spot : null };
    if (plan.do === "news") {
      const country = spot.country ?? whereIs(w.shapes(), spot).country, found = newsFrom(around().items("news"), country, 3);
      if (!country) return { text: "That is open water. No headline is about it." };
      held.list = found; held.at = 0; held.told = { kind: "news" };
      return { text: found.length ? `${found.map(item => `${item.source}, ${ago(item.time, w.now())}: ${item.title.replace(/[.!?…]$/, "")}.`).join(" ")}` : `None of the headlines I have right now is about ${spokenCountry(country)}.`, title: upper(spokenCountry(country).replace(/^the /, "")) };
    }
    if (plan.do === "kind") {
      const { list, text } = kindThere(plan.kind, around(), called === "there" ? "that area" : called, placeOfEntity(spot), spot.whole ? "in" : `within ${NEAR_KM} kilometres of`);
      held.list = list; held.at = 0; held.told = { kind: plan.kind };
      return { text, title: called === "there" ? "" : called, spot: list.length ? null : name ? spot : null, pick: list[0]?.id };
    }
    if (plan.do === "comes") {
      const near = await w.spotOf(plan.near), item = held.chosen;
      return { text: comesWords(item, near?.name ?? "you", near ?? null, around()), title: item.title };
    }
    if (plan.do === "speed" && plan.of === "height") { const km = Math.round((w.globe()?.whereabouts(plan.id)?.alt ?? 420_000) / 1000); return { text: `About ${km.toLocaleString("en-US")} kilometres, or ${Math.round(km / 1.609344).toLocaleString("en-US")} miles, above the ground.` }; }
    if (plan.do === "speed") { const at = w.globe()?.whereabouts(plan.id); return { text: at ? `${Math.round(at.speed * 3.6).toLocaleString("en-US")} kilometres an hour, or ${Math.round(at.speed * 2.23694).toLocaleString("en-US")} miles an hour. It goes round the Earth in about an hour and a half.` : "About 27,600 kilometres an hour, or 17,100 miles an hour. It goes round the Earth in about an hour and a half." }; }
    if (plan.do === "pass") {
      const home = deps.home?.();
      if (!home) return { text: "For that I have to know where you are. Set your city in Right now, and ask me again." };
      try {
        const { text } = await deps.invoke("world_feed", { id: "stations" }), place = { name: home.name, lat: home.lat, lon: home.lon, zone: home.zone || Intl.DateTimeFormat().resolvedOptions().timeZone };
        return { text: stationAnswer({}, stationOrbit(text), place, new Date()).text.replaceAll("\n\n", " ") + guess(home) };
      } catch { return { text: "I could not read the space station's orbit just now." }; }
    }
    return { text: "" };
  }
  async function act(plan) {
    const globe = w.globe(), steer = w.steer();
    switch (plan.do) {
      case "next": return w.go(steer.at + 1);
      case "back": return w.go(Math.max(0, steer.at - 1));
      case "same": return w.go(steer.at);
      case "hold": return w.hold();
      case "page": { const url = held.chosen?.url; if (url) { deps.page(url); w.caption("I opened its page in your browser."); } return; }
      case "before": { const to = held.before.pop(); held.place = null; return w.place(...to); }
      case "here": {
        const { spot, say } = await spotFor(HERE); if (!spot) return tell(say);
        w.status(spot.guess ? `I took ${spot.name} from your time zone. Set your city in Right now.` : "");
        return w.place({ lat: spot.lat, lon: spot.lon }, { town: spot.name });
      }
      case "side": {
        const midnight = -((w.now() / DAY) % 1) * 360;
        w.choose(null); globe?.home(plan.night ? (midnight < -180 ? midnight + 360 : midnight) : sunnySide(w.now()));
        return tell(plan.night ? "This is the side where it is night now. The lights are its towns and cities." : "This is the side the sun shines on right now.");
      }
      case "other": { w.choose(null); w.caption(""); return globe?.home(((globe.centre().lon + 360) % 360) - 180); }
      case "nudge": for (let i = 0; i < 4; i++) globe?.nudge(...plan.way, 0); return w.caption("");
      case "still": globe?.hold(); return w.caption("");
      case "north": if (!w.riding()) globe?.level(); return tell("North is at the top.");
      case "reset": w.setLook("natural"); w.choose(null); w.caption(""); if (w.at() !== null) w.setTime(null); held = { ...none(), before: held.before }; return globe?.home(globe.centre().lon);
      case "close": return w.close();
      case "describe": {
        const on = LAYERS.filter(l => layers.get(l.id).on && !["imagery", "clouds"].includes(l.id)).map(l => l.label.replace(/^(?!NFL)\p{Lu}(?=\p{Ll})/u, letter => letter.toLowerCase())), at = globe?.centre(), land = at && whereIs(w.shapes(), at);
        const view = !at ? "" : at.height > 8_000_000 ? "You are looking at the whole Earth as it is lit right now. " : `You are looking down on ${land.country ? spokenCountry(land.country) : `open water, about ${kilometres(land.sea.km)} kilometres from ${spokenCountry(land.sea.country)}`}. `;
        return tell(`${view}${on.length ? `The marks on it are from ${on.length === 1 ? "this layer" : "these layers"}: ${listed(on)}. Press one and I say what it is.` : "No marks are on. Press Layers to choose some."}`);
      }
      case "only": {
        const keep = new Set([...plan.layers, "imagery", "clouds"]);
        w.choose(null);
        for (const l of LAYERS) if (layers.get(l.id).on && !keep.has(l.id)) void w.set(l.id, false);
        await Promise.all(plan.layers.map(id => (layers.get(id).on ? null : w.set(id, true))));
        return tell(plan.layers.length ? `Only this is on now: ${listed(plan.layers.map(id => LAYER[id].label))}. Say “show everything” to have the rest back.` : "All marks are off. Say “show everything” to have them back.");
      }
      case "off": for (const id of plan.layers) if (layers.get(id).on) void w.set(id, false); if (plan.layers.includes(held.chosen?.layer)) { w.choose(null); held.chosen = null; } return tell(`Turned off: ${listed(plan.layers.map(id => LAYER[id].label))}.`);
      case "everything": await w.goLive(); return tell("The live layers are on. There are more under Layers, such as planes, wind and undersea cables. All of them at once would hide the Earth.");
      case "extreme": {
        const layer = layers.get("weather"); w.caption("Reading the weather…");
        if (!layer.on || layer.state !== "ready") await w.set("weather", true);
        const items = layers.get("weather").items; if (!items.length) return tell("I could not reach the airports' weather just now.");
        const { list, text } = extremeOf(plan.what, items, deps.fahrenheit()); held.list = list; held.at = 0; held.told = { kind: "weather" };
        if (!list.length) w.choose(null);
        return tell(text, { pick: list[0]?.id, title: list[0]?.city });
      }
      case "then": w.setTime(Date.now() - plan.hours * 3_600_000); return tell(`This is the world ${plan.hours % 24 || plan.hours < 24 ? `${plan.hours} hours` : plan.hours === 24 ? "a day" : `${plan.hours / 24} days`} ago. Say “back to now” for the present.`);
      case "replay": await tell("These are the last seven days, from the first to now."); return w.replay();
      case "mute": return w.mute(plan.on);
      default: return undefined;
    }
  }
  async function run(plan) {
    if (plan.plan) return w.perform(plan.plan);
    if (plan.say) { w.stop(); return tell(plan.say, plan); }
    if (!WORDS.has(plan.do)) { if (!["next", "back", "same", "hold", "nothing", "mute"].includes(plan.do)) w.stop(); return act(plan); }
    w.stop(); w.caption("One moment…");
    const turn = w.turn(), { text, title, spot, pick } = await words(plan);
    if (!w.still(turn)) return undefined;
    if (spot) { held.told = { kind: plan.do }; if (w.chosen()) w.choose(null); void w.sail({ lat: spot.lat, lon: spot.lon, height: spot.whole || spot.wide ? 6_500_000 : 2_500_000 }); held.place = { ...spot, title: spot.name, name: spot.name }; held.newer = "place"; }
    return tell(text, { title, pick, fly: !!pick });
  }
  return {
    get held() { return held; },
    forget() { held = none(); },
    /** A new order: what was listed before is no longer meant. */
    fresh(plan) { if (!["zoom", "stop", "look", "layer", "live", "ride", "ask"].includes(plan.action)) Object.assign(held, { chosen: null, list: [], at: 0, told: null }); },
    picked(item) { if (item.layer === "place") return; held.chosen = item; held.newer = "card"; const at = held.list.findIndex(each => each.id === item.id); if (at >= 0) held.at = at; },
    placed(args, info) {
      if (held.place?.args && held.place.args[0] !== args[0]) { held.before.push(held.place.args); if (held.before.length > 20) held.before.shift(); }
      held.place = { ...args[0], ...info, point: false, args, whole: !!args[1].whole, name: info.region || (args[1].whole ? spokenCountry(info.country) : info.town ?? info.title), named: !!info.town && !args[1].whole }; held.newer = "place"; held.chosen = null;
    },
    listed(kind, list, plan = null) { Object.assign(held, { told: { kind, plan }, list, at: 0 }); if (list[0]) { held.chosen = list[0]; held.newer = "card"; } },
    /** The space station, known by name also where there is no 3D to show it. */
    meant(item) { held.chosen = item; held.newer = "card"; },
    judged(item) { held.safe = [...held.safe.filter(each => each.id !== item.id), item].slice(-3); held.told = { kind: "safety" }; },
    said(text) { held.was = text; },
    /** What the owner typed or said to World: true when it was about what is there. */
    async takes(text) { const plan = worldTalk(text, around()); if (!plan) return false; await run(plan); return true; },
    /** The world's own commands, also behind "ok, show me" and before "please". */
    command(text) { const plain = plainOrder(text), plan = plain !== text && parseWorldCommand(plain); return plan && plan.action !== "ask" ? plan : parseWorldCommand(text); },
    /** In the chat, right after World answered: null, { words } or { show }. */
    follow(text) {
      if (!held.was && !held.chosen && !held.place) return null;
      const plan = worldTalk(text, { ...around(), briefing: false });
      if (!plan) { const own = parseWorldCommand(plainOrder(text)); return own && ["zoom", "look", "ride"].includes(own.action) ? { show: () => w.perform(own) } : null; }
      if (plan.here) return null;
      if (plan.say && !plan.fly) { if (plan.pick) { const item = w.find(plan.pick); if (item) Object.assign(held, { chosen: item, newer: "card" }, plan.at === undefined ? {} : { at: plan.at }); } held.was = plan.say; return { words: async () => plan.say }; }
      if (WORDS.has(plan.do)) return { words: async () => { const { text: say, spot } = await words(plan); if (spot) { held.place = { ...spot, title: spot.name }; held.newer = "place"; held.told = { kind: plan.do }; } held.was = say; return say; } };
      return plan.say || plan.plan || ["page", "before", "here", "side", "extreme", "then", "only"].includes(plan.do) ? { show: () => run(plan) } : null;
    },
    /** What the card holds, for her model. */
    about() { const { chosen, place, newer } = held, item = newer === "place" ? null : chosen; return item ? { title: item.title, source: item.source, facts: item.facts } : place ? { title: place.name, source: "Wikipedia", facts: [...(place.country && !place.whole ? [`In ${spokenCountry(place.country)}`] : []), ...(place.about?.summary ? [place.about.summary] : [])] } : null; },
  };
}
