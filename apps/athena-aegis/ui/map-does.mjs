/**
 * MAP-REAL-1: does what was said about the places and the way Maps just showed.
 * The sentence is read in map-real.mjs, the map itself is map-view.mjs. What can
 * be told is told in the conversation; the map opens for what is to be seen.
 * English only, like its reader. Read with quick-answers.mjs.
 */
import { plainReason } from "./now-reach.mjs";
import { stepAlong, stepWords, timeText } from "./map-source.mjs";
import { factWords, mapAlone, mapNext } from "./map-real.mjs";

/* asked in English only */
const BY = { walk: "On foot", bike: "By bike", drive: "By car" }, AGAIN = ["walk", "bike", "drive"], SIZES = [5, 15, 40];
// What the page asks to be typed or pressed can be said as well.
const SPOKEN = [["Tap your own street on the map and press “I'm here”, and I count from there.", "Say “I'm at” with your street and number, or tap it on the map and press “I'm here”, and I count from there."], ["Type it in Maps.", "Tell me here, or type it in Maps."], ["Type a place or an address under Starting point, and I will", "Tell me a place or an address, and I will"], ["Type another place or an address under Starting point.", "Tell me another place or an address."], ["Press Download, and then", "Say “download it” or press Download, and then"], ["Pick a size and press Download when you want it.", "Say “download it”, or pick a size and press Download."]];
/** @param {string} words of the map, for a talk in English */
const spoken = words => SPOKEN.reduce((all, [page, here]) => all.replace(page, here), words);
/** Written the way a place is: "Union Station", "the Museum of Art", "12 Main Street". Anything else counts only when the map has it. */
const isName = text => /^\d+ \p{L}/u.test(text) || text.split(" ").every(word => /^(?:\p{Lu}|(?:of|the|and|at|de|la|on|for)$)/u.test(word));
const NO_START = "I can't sense where you are.";

/** @param {object} app the map's own hands (`talk`), `open` a request of its own, `webOff`, `clock` to write a time of day, and `later` for an answer that waits for its map */
export function mapTalking(app) {
  const { talk } = app, call = place => place.unnamed ? "the place on the map" : place.name, big = text => text.charAt(0).toUpperCase() + text.slice(1);
  const done = (words, held = null) => ({ words, held });
  /** The owner's own marked spot on a saved map, or null. A town's middle is no start. */
  const spot = () => { const me = talk.me; return me && !me.town && talk.covers(me) ? me : null; };
  /** Where a way to these places begins: the last way's start, the marked spot, or the place they were looked for around. */
  const startOf = held => held.way?.from ?? spot() ?? (held.from?.name && !held.from.town ? held.from : null);
  const search = async (name, at) => (await talk.search(name, at))[0] ?? null;
  const addressOf = async place => { if (/^address/.test(place.kind ?? "")) return place.name; const at = await talk.here(place); return at && at.name !== place.name ? at.name : ""; };
  const away = (held, place) => held.from ? `${talk.far(held.from, place)} from ${held.label}` : "";
  const trip = way => `${talk.long(way.meters)}, about ${timeText(way.seconds)}`;
  const lost = name => `“${name}” is not on the maps on this device.`;

  /** What is said about one of the places. */
  async function tell(held, at) {
    const place = held.places[at], street = await addressOf(place), far = away(held, place); await talk.pick(held.places, at);
    return done(`${big(call(place))} is ${street ? `at ${street}` : "on the map"}${far ? `, ${far} in a straight line` : ""}.`, { ...held, at, way: null, ask: "" });
  }
  /** The three ways from `from` to `to`, told for one means or for walking and driving. */
  async function timed(held, from, to, mode, first = "") {
    const ways = await talk.ways(from, to), next = { ...held, ask: "", way: { from, to, mode: mode || "walk", ways } }, told = (mode ? [mode] : ["walk", "drive"]).filter(id => ways[id]?.steps);
    if (!told.length) return done(ways[mode || "walk"].error, next);
    return done(`${first}From ${call(from)} to ${call(to)} it is ${told.map(id => `${trip(ways[id])} ${BY[id].toLowerCase()}`).join(", or ")}.${told.includes("drive") ? " I know no traffic." : ""}`, next);
  }
  /** Starts a way, or asks where it begins. */
  async function lead(held, from, to, mode) { const words = spoken(await talk.travel(from, to, mode)); return done(words, from ? { ...held, at: Math.max(0, held.places?.indexOf(to) ?? 0), ask: "", way: app.last?.way ?? null } : { ...held, ask: "start", to, mode }); }

  async function does(wish, held) {
    const { places = [], way = null } = held, place = places[wish.at ?? held.at ?? 0] ?? places[0];
    if (wish.at >= places.length && ["pick", "time", "route", "address", "fact"].includes(wish.do)) return done(places.length === 1 ? "There is only this one on the map." : `There are only ${places.length} on the map.`, held);
    switch (wish.do) {
      case "no": return done(wish.kept ? "All right, nothing is downloaded." : "All right.");
      // --- her own questions
      case "town": { const wrong = await talk.town(wish.town, held.request, app.later); return wrong ? done(wrong, { ...held, ask: "town" }) : done(sized(held.request), { ask: "offer", request: held.request }); }
      case "size": { const km = SIZES[Math.min(2, Math.max(0, SIZES.indexOf(talk.size?.km ?? 15) + wish.by))]; if (km === talk.size?.km) return done(`That is the ${wish.by < 0 ? "smallest" : "largest"} there is.`, held); const wrong = await talk.resize(km, held.request, app.later); return wrong ? done(wrong, held) : done(sized(held.request), held); }
      case "howbig": return talk.size ? done(sized(held.request), held) : null;
      case "fetch": { const wrong = await talk.fetch(held.request, app.later); if (wrong) return done(wrong, held); return done(`I'm downloading the street map${talk.size ? ` of ${talk.size.name}, ${talk.size.bytes}` : ""}. You can watch it in Maps.${held.request ? " When it is here, I go on with what you asked." : ""}`, { ask: "kind" }); }
      case "unknown": { const me = spot(); return me ? lead(held, me, held.to, held.mode) : done(`${NO_START} Tell me a street with its number, or a place near you.`, held); }
      case "start": {
        const from = await search(wish.name, held.to); if (!from && !wish.sure && !isName(wish.name)) return null; if (!from) return done(`${lost(wish.name)} Is there another place or street near you?`, held);
        return lead(held, from, held.to, held.mode);
      }
      case "here": {
        const at = wish.place ? await search(wish.place, held.from ?? places[0] ?? talk.areas.at(-1)) : place; if (!at && !wish.sure && !isName(wish.place)) return null; if (!at) return done(`${lost(wish.place)} Tell me a street with its number, or a place near you.`, held);
        const street = wish.place && /^\d/.test(wish.place) ? at.name : call(at); talk.keepHere({ name: street === "the place on the map" ? await addressOf(at) || "your spot" : street, lat: at.lat, lon: at.lon, area: talk.areas.find(area => talk.covers(at) && area)?.name }); const me = spot(), first = `I count from ${me?.name ?? street} now, until you say “forget where I am”. `;
        if (held.ask === "start" && me) { const next = await lead(held, me, held.to, held.mode); return done(first + next.words, next.held); }
        if (held.about && me && wish.place) return again(held.about, me, {}, first);
        return done(first.trim(), { ...held, ask: "" });
      }
      // --- the places
      case "pick": return tell(held, wish.at);
      case "next": { const at = (held.at ?? 0) + 1; return at < places.length ? tell(held, at) : done(places.length > 1 ? "That was the last one I found. Say “the first one” to go back." : "That is the only one I found.", held); }
      case "closest": { const first = places[0], far = away(held, first); return done(`${big(call(first))} is the closest${far ? `, ${far} in a straight line` : ""}. Nothing like it on the map is nearer.`, { ...held, at: 0 }); }
      case "list": {
        const rows = places.filter((p, i) => !p.unnamed && places.findIndex(q => q.name === p.name) === i), shown = rows.slice(0, 6); if (rows.length < 2) return done(places.length > 1 ? `There are ${places.length} on the map, and the map has no names for them.` : "That is the only one I found.", held);
        return done(`From the closest on:\n\n${shown.map((p, i) => `${i + 1}. ${p.name}${held.from ? `, ${talk.far(held.from, p)}` : ""}`).join("\n")}\n\n${rows.length > shown.length ? `The map shows ${places.length - shown.length} more. ` : ""}Say a name or its number to see it.`, { ...held, places: [...shown, ...places.filter(p => !shown.includes(p))], at: 0 });
      }
      case "count": return done(places.length >= 12 ? "I show the 12 closest. There may be more farther away." : places.length === 1 ? "Just this one." : `${places.length}, and ${call(places[0])} is the closest.`, held);
      case "address": { const street = await addressOf(place); return done(street ? `${big(call(place))} is at ${street}.` : `The map has no address for ${call(place)}.`, { ...held, at: places.indexOf(place) }); }
      case "fact": {
        const { lacks, look } = factWords(wish.kind), which = wish.which && places.length > 1, kind = held.about ?? "", area = talk.areas.find(a => talk.covers(place))?.name ?? "", street = which || place.unnamed ? "" : await addressOf(place);
        const query = (which || place.unnamed ? [look, kind, held.from?.name && !held.from.town ? held.from.name : "", area] : [place.name, street, area, look]).filter(Boolean).join(" ").replace(/\s+/g, " "), first = `The map knows ${lacks}.`, next = { ...held, at: places.indexOf(place) };
        return app.webOff ? done(`${first} Web access is off in Settings, so I can't look for it either.`, next) : done(`${first} Shall I look on the web for “${query}”?`, { ...next, ask: "web", look: query });
      }
      case "look": return { look: held.look };
      case "time": {
        const from = wish.from ? await search(wish.from, place) : startOf(held); if (wish.from && !from) return done(lost(wish.from), held); if (from) return timed({ ...held, at: places.indexOf(place) }, from, place, wish.mode);
        const far = away(held, place); return done(`${big(call(place))} is ${far ? `${far} in a straight line` : "on the map"}. ${NO_START} Tell me where you start, a street or a place, and I work out the way.`, { ...held, at: places.indexOf(place), ask: "start", to: place, mode: wish.mode });
      }
      case "route": {
        if (wish.to) { const me = spot(), to = await search(wish.to, me ?? talk.areas.at(-1)); return to ? lead({ places: [to], at: 0 }, me, to, wish.mode) : wish.sure || isName(wish.to) ? done(lost(wish.to), held) : null; }
        const from = wish.from ? await search(wish.from, place) : startOf(held); return wish.from && !from ? done(lost(wish.from), held) : lead(held, from, place, wish.mode);
      }
      case "find": return wish.near === undefined ? again(wish.about, held.from ?? null, wish) : again(wish.about, place, wish);
      case "show": if (way) { const words = await talk.travel(way.from, way.to, way.mode); return done(words, held); } return tell(held, held.at ?? 0);
      // --- the way
      case "mode": { const on = way.ways[wish.mode]; return done(on?.steps ? `${BY[wish.mode]} it is ${trip(on)}.${wish.mode === "drive" ? " I know no traffic." : ""}` : on?.error ?? "I found no way like that.", { ...held, step: 0, way: { ...way, mode: wish.mode } }); }
      case "compare": { const all = AGAIN.filter(id => way.ways[id]?.steps).sort((a, b) => way.ways[a].seconds - way.ways[b].seconds); return all.length ? done(`${BY[all[0]]} is the fastest: ${trip(way.ways[all[0]])}. ${all.slice(1).map(id => `${BY[id]} it is ${timeText(way.ways[id].seconds)}`).join(", and ")}${all.length > 1 ? ". " : ""}I know no traffic and no time for parking.`.replace(/, and (By|On) /g, (_, word) => `, and ${word.toLowerCase()} `), held) : null; }
      case "steps": { const on = way.ways[way.mode]; if (!on?.steps) return null; return done(`${BY[way.mode]} from ${call(way.from)} to ${call(way.to)}, ${trip(on)}:\n\n${on.steps.map((step, i, all) => `${i + 1}. ${turn(step, all[i - 1])}`).join("\n")}\n${on.steps.length + 1}. You arrive at ${call(way.to)}.`, { ...held, step: 0 }); }
      case "step": {
        const on = way.ways[way.mode]?.steps; if (!on) return null; const at = wish.at === "next" ? (held.step ?? -1) + 1 : wish.at === "same" ? Math.max(0, held.step ?? 0) : wish.at, next = { ...held, step: Math.min(at, on.length) };
        return done(at >= on.length ? `You arrive at ${call(way.to)}.` : `${turn(on[at], on[at - 1])}.${at === 0 && on.length > 1 ? " Say “next” for the turn after that." : ""}`, next);
      }
      case "back": return timed({ ...held, places: [way.from], at: 0, about: undefined, from: undefined }, way.to, way.from, way.mode);
      case "other": { const name = wish.from ?? wish.to, end = await search(name, way.to); if (!end) return isName(name) ? done(lost(name), held) : null; return wish.from ? timed(held, end, way.to, way.mode) : timed({ ...held, places: [end], at: 0, about: undefined, from: undefined }, way.from, end, way.mode); }
      case "traffic": return done("The saved map knows no traffic, no road works and no tolls, so the times are for an empty road. Plan some extra.", held);
      case "transit": return done(`I have no bus or train times. ${["walk", "drive"].filter(id => way.ways[id]?.steps).map(id => `${BY[id]} it is ${timeText(way.ways[id].seconds)}`).join(", and ").replace(", and By", ", and by")}. The website of the transit company has the times.`, held);
      case "arrive": case "leave": {
        const mode = wish.mode || way.mode, on = way.ways[mode]; if (!on?.steps) return null; const minutes = Math.ceil(on.seconds / 60), other = wish.do === "arrive" ? wish.at + minutes : wish.at - minutes, by = BY[mode].toLowerCase(), caution = mode === "drive" ? " That is without traffic, so plan some extra." : "";
        return done(wish.do === "arrive" ? `If you leave at ${app.clock(wish.at)}, you get there at about ${app.clock(other)} ${by}.${caution}` : `Leave at ${app.clock(other)} at the latest to be there at ${app.clock(wish.at)} ${by}.${caution}`, { ...held, way: { ...way, mode } });
      }
    }
    return null;
  }
  const turn = (step, before) => `${stepWords(step, before)}${stepAlong(step) ? `, ${stepAlong(step).toLowerCase().replace(/^along .*/, () => `along ${step.along}`)}` : ""}, ${talk.long(step.meters)}`;
  const sized = request => `The street map of ${talk.size.name} with ${talk.size.km} km around it is ${talk.size.bytes}. Say “download it” or press Download${request ? ", and then I go on with what you asked" : ""}. “Smaller” and “bigger” change how much around it.`;
  /** Looks for a kind of place, around a place or the middle the last answer had. */
  async function again(about, near, { within = 0 } = {}, first = "") {
    const from = near?.name ? near : null, words = await talk.find(about, from ?? talk.middle, { ...(within && { within }) }); return done(first + spoken(words), app.last);
  }

  /** First sentences about the maps themselves. */
  async function alone(wish) {
    const { areas } = talk, names = areas.map(a => a.name), none = "There is no street map on this device yet. Say “download a map of Chicago”, with your own town in it.";
    switch (wish.action) {
      case "maps": return done(!areas.length ? none : `${areas.length === 1 ? "One street map is" : `${areas.length} street maps are`} on this device: ${areas.map(a => `${a.name}, ${a.km} km around, ${app.size(a.bytes)}`).join("; ")}.`);
      case "drop": if (!areas.length) return done(none); await talk.list(); return done(`Maps is open at your list. Press Remove beside ${wish.about ? names.find(name => name.toLowerCase() === wish.about.toLowerCase()) ?? wish.about : "the map that should go"}, and once more to be sure.`);
      case "renew": return done(areas.length ? `A saved map stays as it was on the day you downloaded it. Say “download a map of ${names.at(-1)}” for the newest one. It takes the place of the old one.` : none);
      case "offline": return done("Yes. Everything of a saved map works with no internet: the streets, finding places and directions. Only getting a new map needs it.");
      case "forget": { const me = talk.me; if (!me || !spot() && !me.town) return done("No spot of yours is kept."); if (!spot()) return done(`I only know your town, ${me.name}. It is kept for the weather, and you can change it in Right now.`); talk.keepHere(null); return done("Your spot is forgotten. “Near me” counts from the middle of your town again."); }
      case "where": { const me = talk.me, own = spot(); return done(own ? `I can't sense that. You told me ${own.name}, and I count from there.` : `${NO_START} ${me ? `I know your town, ${me.name}, and count from its middle. ` : ""}${areas.length ? "Say “I'm at” with a street and its number or a place near you, and I count from there." : ""}`.trim(), areas.length ? { ask: "me", places: [], from: me ? { name: me.name, lat: me.lat, lon: me.lon, town: true } : undefined } : null); }
      case "home": return areas.length ? done("I don't keep your home address. Which street and number is it? I show you the way there.", { ask: "home", places: [] }) : done(none);
      case "kinds": return areas.length ? done("What are you looking for? Food, coffee, groceries, a pharmacy, gas, an ATM, parking, a park or something else?", { ask: "kind", places: [] }) : null;
    }
    return null;
  }

  return Object.freeze({
    /** @returns { words, held } to say and keep, { look } for the web, or null when it is about something else */
    async next(content, said, held, now = new Date()) { const wish = mapNext(content, held, now) ?? (said && said !== content ? mapNext(said, held, now) : null); if (!wish) return null; try { return await does(wish, held); } catch (error) { return done(plainReason(String(error?.message ?? error)), held); } },
    first: (content, here) => mapAlone(content, here), alone, spoken,
    /** Whether the saved maps have a place of this name: "how do I get to sleep" is no way. */
    async knows(name) { const at = await search(name, talk.middle).catch(() => null), plain = text => text.toLowerCase().replace(/^the /, ""); return !!at && (/^\p{Lu}/u.test(name) || plain(at.name) === plain(name)); },
    /** A first sentence that asked for more than a list: the address, or what lies along a way. */
    async beside(request, words, held) {
      const place = held?.places?.[0]; if (!place) return words; if (request.along) return `I can't look along a way, so I looked around you. ${words}`;
      const street = await addressOf(place); return `${words} ${street ? `The address is ${street}.` : "The map has no address for it."}`;
    },
  });
}
/* for every language */
