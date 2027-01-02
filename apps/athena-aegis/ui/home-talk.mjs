/**
 * HOME-TALK-1: what people say about their lights, heating and doors once
 * something was done: "a little brighter", "turn them back on", "and the
 * bedroom", "back to normal", and first sentences home.mjs does not know: "did
 * I lock the front door", "turn off the lights except the bedroom", "it's too
 * cold in here". Fixed rules over what the home says, no model. What is only
 * told ("it's dark in here") is an offer, and a question changes nothing.
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { be, findThings, noSteps, parseHomeRequest, settled, stateWords, targetProblem } from "./home.mjs";

const FRONT = /^(?:(?:yes|yeah|yep|hey|hi|ok|okay|so|um|uh|well|now|great|and|but|then|oh|wait|no|actually|please|athena|cool|nice|thanks|perfect|alright|all right|hm+)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?(?:just )?|please |just |go ahead and )?/i, BACK = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|now|then|right now|real quick))*[.?!\s]*$/i;
const spell = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/\b(what|how|who|where|that|it|there)s\b/gi, "$1's").replace(/\bdont\b/gi, "don't").replace(/\bim\b/gi, "I'm").replace(/\bcant\b/gi, "can't");
export const plainHome = text => spell(text).replace(FRONT, "").replace(BACK, "").trim();
const IT = "(?:it|them|that|this|those|these|the lights?|the lamps?|both|all of (?:it|them)|they)";
const list = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`, capital = text => text.replace(/^./u, letter => letter.toUpperCase());
const names = things => things.length > 5 ? `${things.length} things` : list(things.map(thing => thing.name));
const entrance = thing => thing.kind === "cover" && ["garage", "gate", "door", "garage_door"].includes(thing.class), dead = thing => ["unavailable", "unknown"].includes(thing.state), isOn = thing => !dead(thing) && settled("on", 0, thing);
/** Can this be open: a door, a window, a garage, or blinds. */
const opens = thing => thing.kind === "cover" || thing.kind === "binary_sensor" && ["door", "window", "garage_door", "opening"].includes(thing.class), isOpen = thing => thing.kind === "cover" ? ["open", "opening"].includes(thing.state) : thing.state === "on";
const COLORS = "red|orange|yellow|green|blue|purple|pink|white|cyan|magenta|turquoise|violet|gold|coral|salmon|lavender|lime|teal|indigo";
const kinds = (...all) => thing => all.includes(thing.kind), step = thing => /C/.test(thing.unit) || thing.target <= 40 ? 1 : 2, limited = value => Math.max(1, Math.min(100, Math.round(value)));
const order = (verb, things, value) => things.length ? { verb, ids: things.map(thing => thing.id), ...(value !== undefined && { value }) } : null;
/** Words that make a sentence one for another tool. */
const ELSEWHERE = /\b(?:music|song|volume of the music|timer|alarm clock|reminder|remind|calendar|list|note|weather|outside|computer|laptop|screen|text|letters?|page|photo|picture|car|brightness of (?:my|the) (?:screen|phone|monitor))\b/i;

/** Every lamp a good deal brighter or darker than it is, those that are off left off. */
function dimmed(things, by) {
  const able = things.filter(thing => thing.dims && ["light", "fan", "cover", "media_player"].includes(thing.kind)), lit = able.filter(isOn), on = lit.length ? lit : by > 0 ? able : [];
  const groups = new Map(); for (const thing of on) { const value = limited((isOn(thing) ? thing.level ?? 100 : 0) + by); groups.set(value, [...groups.get(value) ?? [], thing]); }
  return [...groups].map(([value, all]) => order("level", all, value));
}
/** The steps that bring things back to how they were. */
export function backTo(before, things) {
  const steps = []; for (const was of before) {
    const thing = things.find(each => each.id === was.id); if (!thing || dead(was)) continue;
    if (thing.kind === "climate") { if (was.state !== "off" && Number.isFinite(was.target) && was.target !== thing.target) steps.push(order("target", [thing], was.target)); else if (was.state !== "off" && thing.state === "off") steps.push(order("mode", [thing], was.state)); else if (was.state === "off" && thing.state !== "off") steps.push(order("off", [thing])); continue; }
    if (thing.kind === "cover") { if (isOpen(was) !== isOpen(thing)) steps.push(order(isOpen(was) ? "open" : "close", [thing])); continue; }
    if (thing.kind === "lock") { if (was.state !== thing.state) steps.push(order(was.state === "locked" ? "lock" : "unlock", [thing])); continue; }
    if (!["light", "switch", "input_boolean", "fan", "media_player", "vacuum"].includes(thing.kind)) continue;
    if (isOn(was) && thing.dims && Number.isFinite(was.level) && (!isOn(thing) || thing.level !== was.level)) steps.push(order("level", [thing], limited(was.level))); else if (isOn(was) !== isOn(thing)) steps.push(order(isOn(was) ? "on" : "off", [thing]));
  }
  const joined = new Map(); for (const one of steps) { const key = `${one.verb} ${one.value ?? ""}`, all = joined.get(key); if (all) all.ids.push(...one.ids); else joined.set(key, one); } return [...joined.values()];
}
const heatSaid = ({ target, unit }) => `${target}${unit ? "°" : " degrees"}`;

/**
 * @param on { things, last, near } the home as it is; `last` what was done or told just now: { ids, verb, value, before, which, offer }; `near` is whether the last answer was about the home
 * @returns {{ do: { verb: string, ids: string[], value?: number|string }[], say?: string } | { say: string, offer?: object[], ids?: string[] } | null}
 */
export function homeTalk(content, { things = [], last = null, near = false } = {}) {
  const text = plainHome(content), is = form => kept(`^(?:${form})$`, "i").exec(text); if (!text || text.length > 120 || !things.length) return null; let m;
  const find = ids => (ids ?? []).map(id => things.find(thing => thing.id === id)).filter(Boolean), these = near ? find(last?.ids) : [], act = (...steps) => { const all = steps.flat().filter(Boolean); return all.length ? { do: all } : null; };
  const heat = things.filter(kinds("climate")), lights = things.filter(kinds("light")), ask = (wanted, why) => ({ say: `Which one do you mean: ${list(wanted.slice(0, 6).map(thing => thing.name)).replace(/ and (?=[^,]*$)/, " or ")}?`, which: wanted.map(thing => thing.id), why });

  // ── A yes, a no, one of several ──
  if (near && last?.offer) {
    if (is("(?:yes|yeah|yep|sure|ok|okay|do it|go ahead|please do|yes please|sounds good|please)(?:[, ]+(?:please|do it|do that|go ahead|thanks))*") || /^(?:yes|sure|ok|okay)\b[, ]*(?:please)?[.! ]*$/i.test(spell(content))) return { do: last.offer };
    if (/^(?:no|nope|nah|not now|leave it|never ?mind|no thanks|no thank you)[.! ]*$/i.test(spell(content))) return { say: "All right, I left it as it is." };
    if (m = is("(?:no[, ]+)?(?:to |make it |set it to |rather )?(\\d{2})(?: degrees)?(?: (?:is fine|is enough|instead))?")) { const { verb, ids } = last.offer[0]; if (verb === "target") return { do: [{ verb, ids, value: Number(m[1]) }] }; }
  }
  if (near && last?.which) {
    const all = find(last.which), nth = { first: 0, second: 1, third: 2, fourth: 3, last: all.length - 1 }, then = some => some.length ? { do: [{ verb: last.verb, ids: some.map(thing => thing.id), ...(last.value !== undefined && { value: last.value }) }] } : null;
    if (is("(?:all|both|every one|each)(?: of (?:them|these|those))?|all (?:two|three|four|five)|the lot")) return then(all); if (m = is("(?:the )?(first|second|third|fourth|last)(?: one)?")) return all[nth[m[1].toLowerCase()]] ? then([all[nth[m[1].toLowerCase()]]]) : null;
    const said = text.replace(/^(?:the |in the |my )/i, "").replace(/ (?:one|light|lamp)s?$/i, "").toLowerCase(), fits = all.filter(thing => `${thing.name} ${thing.room}`.toLowerCase().includes(said)); if (said.length > 2 && fits.length && fits.length < all.length) return then(fits.length > 1 ? fits.filter(thing => thing.name.toLowerCase().includes(said)).slice(0, 1).concat() : fits);
  }

  // ── Several things in one order, all of them or none ──
  const whole = words => { const request = parseHomeRequest(words, things); return request?.action === "do" ? order(request.verb, find(request.ids), request.value) : null; };
  if (m = is("(?:turn|switch) (?:on )?(.{3,40}?)(?: on)? (?:to|at) (\\d{1,3}) ?(?:%|percent)")) { const one = whole(`set ${m[1]} to ${m[2]}%`); if (one) return { do: [one] }; }
  if (/ and |, /.test(text) && !/ (?:except|but) /i.test(text)) {
    const parts = text.split(/,? and (?:then )?|, (?:then )?/i).map(part => part.trim()).filter(Boolean), head = /^((?:turn|switch|shut) (?:on|off)|lock|unlock|close|open|dim|shut) /i.exec(parts[0])?.[1], tail = /^(turn|switch|shut|set|make) .+?( on| off| to \d+ ?(?:%|percent)| to \d+ degrees)$/i.exec(text);
    const all = parts.length < 5 && parts.length > 1 ? parts.map((part, at) => whole(part) ?? (head && at ? whole(`${head} ${part}`) : null) ?? (tail ? whole(`${/^(?:turn|switch|shut|set|make) /i.test(part) ? "" : `${tail[1]} `}${part}${part.toLowerCase().endsWith(tail[2].toLowerCase()) ? "" : tail[2]}`) : null)) : []; if (all.length && all.every(Boolean)) return { do: all };
  }

  // ── The same order in fewer words ──
  if (m = is("(?:all )?(?:the )?lights (on|off|out)|all (?:the |of the )?lights (on|off|out)|(?:kill|cut) (?:all )?(?:the )?lights")) return { words: `turn ${(m[1] ?? m[2]) === "on" ? "on" : "off"} all the lights` };
  if (is("everything off") || near && is("all off")) return homeTalk("turn everything off", { things, last, near }) ?? { words: "turn everything off" };

  // ── Questions: nothing is changed ──
  if (near && last?.before && is("what did you (?:just )?(?:do|change|turn (?:on|off)|switch (?:on|off)|open|close|lock)(?: (?:just now|there))?")) return { say: `That was ${list(find(last.ids).slice(0, 8).map(thing => thing.name))}. ${told(find(last.ids))}`, ids: last.ids };
  if (m = is("(?:is|did i leave) (?:the |my )?(.{3,24}? door) (?:still )?(open|closed|shut)")) { const sees = findThings(m[1], things, opens), locks = findThings(m[1], things, kinds("lock")); if (!(sees.which ?? sees).length && Array.isArray(locks) && locks.length) return { say: `I can only see the lock there, not whether the door stands open. ${told(locks)}`, ids: locks.map(thing => thing.id) }; }
  if (m = is("(?:did|have) (?:i|we|you|anybody|anyone|somebody) (?:remember to |already )?(lock|locked|close|closed|shut|turn off|turned off|switch off|switched off|leave|left)(?: on| open| unlocked| running)? (?:the |my |all (?:the |my )?)?(.+?)(?: (on|off|open|unlocked|running|up))?")) {
    const word = m[1].toLowerCase(), found = findThings(/^all\b/i.test(text.slice(text.toLowerCase().indexOf(word) + word.length).trim()) ? `all ${m[2]}` : m[2], things, /^lock/.test(word) || m[3]?.toLowerCase() === "unlocked" ? kinds("lock") : /clos|shut/.test(word) || m[3]?.toLowerCase() === "open" ? opens : thing => !["scene", "script", "sensor", "person"].includes(thing.kind)), all = Array.isArray(found) ? found : things.filter(thing => found.which.includes(thing.name));
    return all.length ? { say: told(all), ids: all.map(thing => thing.id) } : null;
  }
  if (m = is(`(?:is|are) (?:everything|all|it all|the (?:whole )?(?:house|place)|all the (.+?)|the (doors|windows|locks|lights|blinds)) (?:really |still )?(off|locked(?: up)?|closed|shut|on|open|unlocked)`)) {
    const word = m[3].toLowerCase().split(" ")[0], noun = (m[1] ?? m[2] ?? "").toLowerCase(); if (ELSEWHERE.test(noun)) return null;
    const all = /lock/.test(word) ? things.filter(kinds("lock")) : /^o(?:n|ff)$/.test(word) ? things.filter(kinds(...(/light|lamp/.test(noun) ? ["light"] : ["light", "fan", "media_player", "switch", "input_boolean"]))) : things.filter(thing => opens(thing) && (!noun || (/window/.test(noun) ? thing.class === "window" : /blind|shade|curtain/.test(noun) ? thing.kind === "cover" && !entrance(thing) : /door/.test(noun) ? thing.class !== "window" && (thing.kind !== "cover" || entrance(thing)) : true)));
    if (!all.length || noun && !/door|window|lock|light|lamp|blind|shade|curtain|fan|plug|switch/.test(noun)) return null; const yes = thing => /^lock/.test(word) ? thing.state === "locked" : word === "unlocked" ? thing.state === "unlocked" : word === "on" ? isOn(thing) : word === "off" ? !isOn(thing) : word === "open" ? isOpen(thing) : !isOpen(thing), still = all.filter(thing => !dead(thing) && !yes(thing)), gone = all.filter(dead);
    return { say: `${still.length ? `No: ${told(still)}` : all.length - gone.length ? `Yes, all ${all.length - gone.length} ${be(all)} ${word}.`.replace(/^Yes, all 1 \w+/, `Yes, ${all.find(thing => !dead(thing))?.name} is`) : ""}${gone.length ? ` ${names(gone)} ${be(gone)} not answering.` : ""}`.trim(), ids: (still.length ? still : all).map(thing => thing.id) };
  }
  if (is("(?:is|who is|who's) (?:anybody|anyone|somebody|someone|everybody|everyone)? ?(?:at )?(?:home|in the house|there)")) { const people = things.filter(kinds("person")); return people.length ? { say: told(people), ids: people.map(thing => thing.id) } : / (?:home|in the house)$/i.test(text) ? { say: "I can't tell. Nothing in your home senses people." } : null; }
  if (near && heat.length && is("how (?:warm|hot|cold) is it(?: now)?")) return { say: told(heat.slice(0, 4)), ids: heat.slice(0, 1).map(thing => thing.id) };
  if (near && these.length && is(`(?:is|are) ${IT} (?:really |still )?(?:on|off|open|closed|shut|locked|unlocked|working|running|playing)|(?:did|does) (?:it|that|they) work|what(?:'s| is| are) (?:it|they|that) (?:set to|at|on|now)|how (?:bright|warm|high|hot) (?:is|are) ${IT}`)) return { say: told(these), ids: these.map(thing => thing.id) };
  if ((near || /in here|inside|indoors|in the house|at home/i.test(text)) && is("(?:what(?:'s| is) the temperature|how (?:warm|cold|hot) is it)(?: (?:in here|inside|indoors|in the house|at home|right now))*") && heat.length) return { say: told(heat.filter(thing => !dead(thing)).slice(0, 4)), ids: heat.slice(0, 1).map(thing => thing.id) };
  if (is("what (?:can|do) you (?:control|see)(?: (?:here|in my (?:house|home)|at home))?|what(?:'s| is)(?: there)? in my (?:smart )?home|what (?:devices|things|lights|rooms) (?:do (?:i|you|we) have|are there|can you (?:control|see|turn on))(?: (?:here|at home))?|(?:show|list|tell) (?:me )?(?:all )?my (?:devices|lights|smart home things)|which (?:lights|devices) (?:do i have|can you (?:control|see))")) {
    const sorts = [["light", "light"], ["lock", "lock"], ["thermostat", "climate"], ["blind, door or gate", "cover"], ["fan", "fan"], ["plug or switch", "switch", "input_boolean"], ["TV or speaker", "media_player"], ["vacuum", "vacuum"], ["scene", "scene", "script"]], wantLights = /\blights?\b/i.test(text), lines = sorts.filter(([, kind]) => !wantLights || kind === "light").map(([label, ...all]) => [label, things.filter(kinds(...all))]).filter(([, all]) => all.length);
    return lines.length ? { say: `In your home I can reach:\n\n${lines.map(([label, all]) => `- ${capital(label.replace(/^(\w+)$/, all.length > 1 ? "$1s" : "$1").replace(/^blind, door or gate$/, all.length > 1 ? "blinds, doors and gates" : "blinds and doors").replace(/^plug or switch$/, "plugs and switches").replace(/^TV or speaker$/, "TV and speakers"))}: ${list(all.slice(0, 8).map(thing => thing.name))}${all.length > 8 ? ` and ${all.length - 8} more` : ""}`).join("\n")}` } : null;
  }
  if (near && is(`(?:what(?:'s| is)|which (?:ones|things) are) (?:still |left )?on(?: right now)?|is anything (?:still |left )?on`)) { const on = things.filter(thing => ["light", "fan", "media_player", "switch", "input_boolean"].includes(thing.kind) && isOn(thing)); return { say: on.length ? `${capital(names(on))} ${be(on)} on.` : "Nothing is on.", ids: on.map(thing => thing.id) }; }

  // ── Not now but later: that is no ability of hers ──
  if ((m = is("((?:turn|switch|shut) (?:on|off) .+?|(?:turn|switch|shut) .+? (?:on|off)|lock .+?|unlock .+?|(?:open|close) .+?|set .+?|dim .+?) (in (?:\\d+|an?|half an|ten|five|fifteen|twenty|thirty) (?:minutes?|hours?|hour)|at (?:\\d{1,2}(?::\\d\\d)? ?(?:am|pm|o'clock)?|noon|midnight|sunset|sunrise|dusk|dawn)|(?:every|each) .+|when .+|after .+|tonight|tomorrow.*|later)")) && !/degrees|percent|%/.test(m[2]) && !/\b(?:music|song|radio|playlist|podcast|alarm|timer|phone|computer|pc)\b/i.test(m[1])) {
    const phrase = m[1].replace(/^(?:turn|switch|shut) (?:on|off) |^(?:turn|switch|shut) | (?:on|off)$|^(?:lock|unlock|open|close|dim|set) /gi, "").trim(), named = these.length && kept(`^${IT}$`, "i").test(phrase) ? these : findThings(phrase, things); if (!(named.which ?? named).length) return missing(phrase);
    return { say: `I can only do that right away, not later or by the clock. ${/^(?:in|at \d|at noon|at midnight|tonight|tomorrow)/i.test(m[2]) ? `Say “remind me ${m[2]} to ${m[1]}”, and I remind you.` : "An automation in Home Assistant can."}` };
  }

  // ── All off, and it is already ──
  if (is("(?:turn|switch|shut) (?:everything|it all) off|(?:turn|switch|shut) off everything") && !things.some(thing => ["light", "fan", "media_player"].includes(thing.kind) && isOn(thing))) {
    const plugs = things.filter(thing => ["switch", "input_boolean"].includes(thing.kind) && isOn(thing)); return { say: `Lights, fans, TV and speakers are off already.${plugs.length ? ` ${capital(names(plugs))} ${be(plugs)} on. I leave plugs alone until you name one.` : ""}`, ids: plugs.map(thing => thing.id) };
  }

  // ── All but some ──
  if (m = is("(?:turn|switch|shut) (on|off) (?:all )?(?:of )?(?:the |my )?(lights?|lamps?|everything|blinds|fans)(?: (?:in|on) (?:the |my )?.+?)?,? (?:except(?: for)?|but(?: not)?|apart from|other than|besides) (?:for )?(?:the |my |in the )?(.+)")) {
    const noun = m[2].toLowerCase(), group = things.filter(thing => noun === "everything" ? ["light", "fan", "media_player"].includes(thing.kind) : /fan/.test(noun) ? thing.kind === "fan" : thing.kind === "light"), out = m[3].split(/,| and (?:the )?/).map(part => part.replace(/^(?:the|my|in the|one in the) /i, "").replace(/ (?:one|ones|lights?|lamps?)$/i, "").trim().toLowerCase()).filter(Boolean), spared = group.filter(thing => out.some(word => thing.room.toLowerCase() === word || thing.name.toLowerCase().includes(word)));
    if (!spared.length) return { say: `I find no ${noun === "everything" ? "" : `${noun.replace(/s$/, "")} `}“${m[3]}” in your home, so I left everything as it is.`.replace("no “", "nothing called “") }; const rest = group.filter(thing => !spared.includes(thing) && !dead(thing));
    return rest.length ? { do: [order(m[1].toLowerCase(), rest)] } : null;
  }

  // ── What is only told is an offer ──
  if (heat.length && (m = is("(?:it's|its|it is|i'm|i am|we're|it feels|it's getting|i feel|brr+,? it's) (?:a (?:bit|little) |way |much |so |too |really |very |getting |kind of |pretty |freaking )*(cold|chilly|freezing|cool|hot|warm|stuffy|boiling|sweating)(?: (?:in here|inside|in the (house|room|.{3,14}room)|at home))?")) && (near && last || /in here|inside|in the|at home/i.test(text)) && (!m[2] || /^(?:house|room)$/i.test(m[2]) || things.some(thing => thing.room.toLowerCase() === m[2].toLowerCase()))) {
    const up = /cold|chill|freez|cool/i.test(m[1]), one = heat.length === 1 ? heat[0] : these.find(kinds("climate")); if (!one) return { say: `Which thermostat: ${list(heat.map(thing => thing.name))}?`.replace(/ and (?=[^,]*$)/, " or ") }; if (one.state === "off" || !Number.isFinite(one.target)) return { say: `${one.name} is ${stateWords(one)}. I can set a temperature once its heating or cooling is on.`, ids: [one.id] };
    const value = one.target + (up ? 1 : -1) * step(one); return { say: `${one.name} is set to ${heatSaid(one)}${Number.isFinite(one.now) ? `, and it is ${one.now}° now` : ""}. Shall I set it to ${value}?`, ids: [one.id], offer: [order("target", [one], value)] };
  }
  if (lights.length && (m = is("(?:it's|its|it is|it's getting) (?:a (?:bit|little) |way |so |too |really |very |pretty )*(dark|dim|bright)(?: (?:in here|inside|in the (.{3,20}?)))?|i can't see (?:anything|a thing)(?: in here| in the (.{3,20}?))?"))) {
    const room = (m[2] ?? m[3] ?? "").toLowerCase(), less = m[1]?.toLowerCase() === "bright"; if (near && these.some(kinds("light")) && !room) return act(dimmed(these.filter(kinds("light")), less ? -30 : 30)); if (!near && !/in here|inside|in the/i.test(text)) return null;
    const here = room ? lights.filter(thing => thing.room.toLowerCase() === room) : less ? lights.filter(isOn) : []; if (here.length && !less) return { say: `Shall I turn on ${names(here)}?`, ids: here.map(thing => thing.id), offer: [order("on", here)] }; if (here.length) return { say: `Shall I dim ${names(here)}?`, ids: here.map(thing => thing.id), offer: dimmed(here, -30) };
    const rooms = [...new Set(lights.map(thing => thing.room).filter(Boolean))]; return less ? null : { say: `I can turn a light on, but I can't see where you are. Say “turn on the ${(rooms[0] ?? "living room").toLowerCase()} lights”.${rooms.length > 1 ? ` There is light in ${list(rooms.map(each => each.toLowerCase()))}.` : ""}` };
  }

  // ── Warmer, cooler ──
  const WAY = new Map([["warmer", 1], ["hotter", 1], ["higher", 1], ["up", 1], ["cooler", -1], ["colder", -1], ["lower", -1], ["down", -1]]), said = text.toLowerCase().replace(/[.,!?]/g, "").split(" "), one = these.find(kinds("climate")) ?? (heat.length === 1 ? heat[0] : null), named = /\b(?:heat|heating|temperature|thermostat|house)\b|\b(?:warmer|hotter|cooler|colder)\b.* (?:in here|inside)$/i.test(text);
  const off = each => ({ say: `${each.name} is ${stateWords(each)}. I can set a temperature once its heating or cooling is on.`, ids: [each.id] });
  // "Turn the AC up" is colder to one and a higher number to another, so that stays a number to say.
  if (heat.length && (named || near && these.some(kinds("climate"))) && said.length < 12 && !/^(?:(?:set|put) (?:up|down)|\d up)$/i.test(text) && said.every(word => WAY.has(word) || /^(?:make|turn|set|put|bring|crank|it|that|the|this|heat|heating|temperature|thermostat|house|place|a|an|bit|little|touch|tad|notch|couple|of|much|slightly|some|more|still|even|by|in|here|inside|degrees?|\d|one|two|three|four|five)$/.test(word)) && said.some(word => WAY.has(word))) {
    if (!one) return ask(heat); if (one.state === "off" || !Number.isFinite(one.target)) return off(one); const way = WAY.get(said.findLast(word => WAY.has(word))), number = { one: 1, two: 2, three: 3, four: 4, five: 5 }[said.find(word => /^(?:one|two|three|four|five)$/.test(word))] ?? Number(said.find(word => /^\d$/.test(word)));
    return { do: [order("target", [one], one.target + way * (number || (/\bcouple\b/.test(text) ? 2 : /\b(?:bit|little|touch|tad|notch|slightly)\b/i.test(text) ? 1 : step(one))))] };
  }
  if (near && one && these.includes(one) && one.state !== "off" && Number.isFinite(one.target)) {
    const was = last.verb === "target" && last.before?.find(thing => thing.id === one.id)?.target; if (Number.isFinite(was) && was !== one.target && (m = is("(?:by |no,? |make it )?(\\d)(?: degrees)?(?: more)?"))) return { do: [order("target", [one], was + Math.sign(one.target - was) * Number(m[1]))] };
    if (m = is(`(?:(?:that's|it's|still|way|a bit|a little|now it's) )*too (warm|hot|cold|cool)`)) return { do: [order("target", [one], one.target + (/w|h/.test(m[1][0]) ? -1 : 1) * step(one))] };
  }
  // ── A lamp that is not there: her model would say "done" to it ──
  if (lights.length && (m = is("(?:turn|switch|put) (on|off) (?:the |my )?(.{2,24}?) (lights?|lamps?)|(?:turn|switch|put) (?:the |my )?(.{2,24}?) (lights?|lamps?) (on|off)")) && !/\b(?:night|flash|high|traffic|back|head|brake|all|every|both|moon|sun|green|status|these|those|them)\b/i.test(m[2] ?? m[4])) {
    const none = missing(`${m[2] ?? m[4]} ${m[3] ?? m[5]}`); if (none) return none;
  }
  if (near && (m = is("(.{4,60}?),? (?:too|as well|also)")) && /^(?:turn|switch|shut|lock|close|open|dim|set|start|run|play|pause)\b/i.test(m[1]) && !kept(`\\b${IT}\\b`, "i").test(m[1])) return { words: m[1] };
  if (!near || !these.length) return again();

  // ── Heating that was turned off, music and films ──
  const off_ = last.before?.find(thing => thing.kind === "climate" && thing.state !== "off"), now_ = off_ && things.find(thing => thing.id === off_.id);
  if (now_?.state === "off" && is(`(?:turn|switch|put) (?:(?:${IT}|the (?:ac|air|heat|heating|thermostat)) )?(?:back )?on(?: (?:again|${IT}|the (?:ac|air|heat|heating|thermostat)))?(?: again)?`)) return { do: [order("mode", [now_], off_.state)] };
  const plays = these.filter(kinds("media_player")); if (plays.length && (m = is(`(pause|stop|play|resume|unpause|continue|skip|next)(?: (?:${IT}|one|this one))?(?: again)?`))) return { do: [order({ pause: "pause", stop: "pause", skip: "next", next: "next" }[m[1].toLowerCase()] ?? "play", plays)] };

  const robots = these.filter(kinds("vacuum")); if (robots.length && is(`(?:stop|pause|send|call) (?:${IT}|back|${IT} (?:home|back))|(?:go )?home`)) return { do: [order("off", robots)] };
  if (last.verb === "run" && is("undo(?: (?:it|that|this))?|(?:put|set|change|turn) (?:it|that|everything) back")) return { say: "A scene I can't take back, because your home doesn't say what it changed. Tell me what to turn on or off instead.", ids: last.ids };

  // ── The same things again ──
  const climate = these.find(kinds("climate")), lamps = these.filter(kinds("light"));
  if (climate && (m = is("(?:make|set|put|turn) (?:it|that) (?:up |down )?(?:to |at )?(\\d{2})(?: degrees)?|(?:no,? )?(?:rather |make that |to )?(\\d{2})(?: degrees)?(?: (?:instead|rather))?"))) { const value = Number(m[1] ?? m[2]); return /^(?:to )?\d+$/.test(text) && targetProblem(value, climate) ? null : { do: [order("target", [climate], value)] }; }
  if (is(`undo(?: (?:it|that|this))?|(?:put|set|change|turn|bring) ${IT} back(?: (?:how|the way|to how|to the way) (?:it|they) (?:was|were)(?: before)?)?|(?:go )?back to (?:normal|before|how (?:it|they) (?:was|were)|the way (?:it|they) (?:was|were))|as (?:it was|they were|before)|normal(?: again)?|(?:make|set) ${IT} normal(?: again)?|(?:like|the way) (?:it was )?before|that was a mistake`) && last.verb && last.before) {
    const steps = backTo(last.before, things), colored = last.verb === "color"; if (colored) return { do: [...steps.filter(step => step.verb === "off"), order("color", lamps, "white")].filter(Boolean), say: "I can't see which color it had before, so I made it white." }; return steps.length ? { do: steps } : { say: "It is as it was before." };
  }
  if (m = is(`(?:(?:turn|switch|shut|put) )?(?:${IT} )?(?:back )?(on|off)(?: ${IT})?(?: (?:again|too|as well))?|(?:turn|switch|shut) (on|off) ${IT}|(?:kill|cut) ${IT}`)) {
    const on = (m[1] ?? m[2] ?? "off").toLowerCase() === "on", usable = these.filter(thing => !["lock", "cover", "sensor", "binary_sensor", "scene", "script"].includes(thing.kind) && !(thing.kind === "climate" && on)); if (!usable.length || /\bthe (?:light|lamp)s?\b/i.test(text) && usable.every(thing => isOn(thing) === on)) return null;
    // "Turn them back on": only those that were on before.
    if (on && last.verb === "off" && last.before) { const steps = backTo(last.before, things); if (steps.length) return { do: steps }; } return { do: [order(on ? "on" : "off", usable)] };
  }
  if (m = is(`(?:(lock|unlock|close|open|shut) (?:${IT}|up)|(?:lock|close|open|shut) ${IT} (?:again|back|up)|(close|open|lock|unlock|shut) again)`)) { const verb = (m[1] ?? m[2] ?? text.split(" ")[0]).toLowerCase(), fits = these.filter(/lock/.test(verb) ? kinds("lock") : kinds("cover")); return fits.length ? { do: [order(verb === "shut" ? "close" : verb, fits)] } : these.some(opens) && !/lock/.test(verb) ? { say: `I can only see whether ${names(these.filter(opens))} ${be(these)} open. Nothing there can move ${these.length > 1 ? "them" : "it"}.`, ids: last.ids } : null; }
  if (is(`(?:make (?:${IT} )?)?(?:${IT} )?(?:a (?:bit|little|touch|tad) |much |some |slightly )*(?:more light|brighter|lighter)(?: still)?|(?:even |still )?brighter|brighten (?:${IT}(?: up)?|up)|(?:turn |bring )?${IT} up(?: (?:a (?:bit|little)|some))?|turn up ${IT}|(?:that's |it's |they're |still |way )*too dark|not bright enough|more light|brighter`)) return shade(1);
  if (is(`(?:make (?:${IT} )?)?(?:${IT} )?(?:a (?:bit|little|touch|tad) |much |some |slightly )*(?:less (?:light|bright)|dimmer|darker|softer)(?: still)?|(?:even |still )?(?:dimmer|darker)|dim ${IT}(?: (?:a (?:bit|little)|down|some))*|(?:turn |bring )?${IT} down(?: (?:a (?:bit|little)|some))?|turn down ${IT}|(?:that's |it's |they're |still |way |a bit |a little )*too bright|not so bright`)) return shade(-1);
  if (m = is(`(?:(?:make|set|dim|turn|put|bring) )?(?:${IT} )?(?:up |down )?(?:to |at )?(?:(\\d{1,3}) ?(?:%|percent)|(half)(?: ?(?:way|brightness))?|(full|max(?:imum)?|all the way(?: up)?|as bright as (?:it goes|possible))(?: (?:brightness|power))?|(all the way down|as (?:dim|low) as (?:it goes|possible)|the lowest|minimum))`)) { const value = m[1] ? Math.min(100, Number(m[1])) : m[2] ? 50 : m[3] ? 100 : 5; if (m[3] && !lamps.length) return null; const fits = these.filter(kinds("light", "cover", "fan", "media_player")); return fits.length ? { do: [order("level", fits, value)] } : null; }
  if (lamps.length && (m = is(`(?:(?:make|turn|set|change|paint) )?(?:${IT} )?(?:to |into )?(?:(?:how about|what about|try|maybe|now) )?(${COLORS})(?: (?:instead|then|please))?`))) return { do: [order("color", lamps, m[1].toLowerCase())] };
  return again();

  function missing(phrase) {
    const found = findThings(phrase, things), bare = phrase.replace(/^(?:the|my|all the|all my) /i, ""); if (!/ (?:lights?|lamps?)$/i.test(bare) || !lights.length || (found.which ?? found).length) return null;
    return { say: `I find no ${bare} in your home. I can reach ${list(lights.slice(0, 6).map(thing => thing.name))}${lights.length > 6 ? ` and ${lights.length - 6} more` : ""}.` };
  }
  function shade(way) { const big = /\bmuch|way\b/i.test(text), small = /\b(?:bit|little|touch|tad|slightly)\b/i.test(text), steps = dimmed(these, way * (big ? 40 : small ? 15 : 25)); return steps.length ? { do: steps } : these.some(kinds("light", "media_player", "fan")) ? { say: these.some(thing => thing.dims) ? `${capital(names(these.filter(thing => thing.dims)))} ${be(these)} off.` : these.length === 1 ? noSteps(these[0]) : `${capital(names(these))} can only be on or off.`, ids: last.ids } : null; }
  /** "And the bedroom", "the kitchen too", "same in the hall": what was done, somewhere else. */
  function again() {
    if (!near || !last?.verb || !last.ids?.length || ["run", "arm"].includes(last.verb) || !(m = is("(?:(?:also|same|the same|do the same|same thing|what about|how about|and)(?: (?:for|in|with|to))? )?(?:the |my |in the )?(.{3,30}?)(?: (?:too|as well|also|next))?"))) return null;
    const marked = /^(?:also|same|the same|do the same|what about|how about)\b|\b(?:too|as well|also)$/i.test(text) || /^\W*(?:and|also)\b/i.test(spell(content)); if (!marked) return null;
    const kind = things.find(thing => thing.id === last.ids[0])?.kind, place = m[1].toLowerCase().replace(/ (?:lights?|lamps?|ones?)$/, ""), room = things.filter(thing => thing.kind === kind && thing.room.toLowerCase() === place), fits = thing => thing.kind === kind || ["on", "off"].includes(last.verb) && ["light", "fan", "switch", "input_boolean", "media_player"].includes(thing.kind), named = things.filter(thing => fits(thing) && ` ${thing.name.toLowerCase()} `.includes(` ${place} `)), some = room.length ? room : findThings(m[1], things, fits), found = Array.isArray(some) && !some.length && named.length === 1 ? named : some;
    if (Array.isArray(found)) return found.length ? last.verb === "tell" ? { say: told(found), ids: found.map(thing => thing.id) } : { do: [order(last.verb, found, last.value)] } : things.some(thing => thing.room.toLowerCase() === place) ? { say: `I find nothing like that in the ${m[1].replace(/^the /i, "")}.` } : null; return ask(things.filter(thing => found.which.includes(thing.name)));
  }
}
/** "Front door is locked. Garage door is open." */
function told(things) { return things.slice(0, 8).map(thing => `${capital(thing.name)} ${be([thing])} ${stateWords(thing)}.`).join(" "); }
