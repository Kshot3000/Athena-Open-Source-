/**
 * HOME-1: carries out what home.mjs understood, one request at a time. It
 * reads the home before and after, so what she says is what the home says.
 */
import { doneWords, needsYes, parseHomeRequest, settled, targetProblem, tellWords } from "./home.mjs";
import { plainTrouble } from "./trouble.mjs";

const words = error => plainTrouble(error).replace(/^(?:Error: )+/, "");
/** @param host {native(command, args), wait(ms), changed(), needs()} */
export function createHome(host) {
  let status = { linked: false, address: "", at_home: false }, things = [], problem = "", card = null, answerCard = null, busy = false, read = 0;
  const changed = () => host.changed(), find = id => things.find(thing => thing.id === id);
  async function look() {
    const mine = ++read;
    try { const found = await host.native("things"); if (mine === read) { things = found; problem = ""; } }
    catch (error) { if (mine === read) { problem = words(error); if (problem === "NOT_LINKED") { status = { linked: false, address: "", at_home: false }; things = []; problem = ""; } } }
    changed(); return things;
  }
  async function ask(content) {
    card = content; changed(); host.needs();
    const yes = await new Promise(done => { answerCard = done; });
    card = answerCard = null; changed(); return yes;
  }
  /** Do one thing and report it from what the home says afterwards. */
  async function act(ids, verb, value) {
    if (busy) return "I am still on the last thing you asked for.";
    busy = true;
    try {
      const wanted = ids.map(find).filter(Boolean); if (!wanted.length) return "Home Assistant no longer has that.";
      if (verb === "target") { const wrong = targetProblem(value, wanted[0]); if (wrong) return wrong; }
      if (verb === "level") { const fixed = wanted.filter(thing => !thing.dims); if (fixed.length === wanted.length) return `${wanted[0].name} can only be on or off.`; ids = wanted.filter(thing => thing.dims).map(thing => thing.id); if (value === 0 && wanted.every(thing => thing.kind === "light")) { verb = "off"; value = undefined; } }
      const why = needsYes(verb, wanted);
      if (why && !await ask({ title: "Shall I do this?", reason: why, verb, names: wanted.map(thing => thing.name) })) return "All right, I left it as it is.";
      await host.native("do", { ids, action: verb, value: value ?? null });
      for (let tries = 0; tries < 6; tries++) { await host.wait(tries ? 700 : 350); await look(); if (ids.every(id => find(id) && settled(verb, value, find(id)))) break; }
      if (problem) return `I sent it, but could not check it: ${problem}`;
      const now = ids.map(find).filter(Boolean);
      return doneWords(verb, value, now.filter(thing => settled(verb, value, thing)), now.filter(thing => !settled(verb, value, thing)));
    } catch (error) { return `That did not work. ${words(error)}`; }
    finally { busy = false; changed(); }
  }
  return Object.freeze({
    get status() { return status; }, get things() { return things; }, get problem() { return problem; }, get card() { return card; }, get busy() { return busy; },
    look, act, answer(yes) { answerCard?.(yes === true); },
    async start() { status = await host.native("status") ?? status; if (status.linked) await look(); else changed(); },
    async link(address, token) { status = await host.native("link", { address, token }); await look(); },
    async unlink() { answerCard?.(false); await host.native("unlink"); read++; status = { linked: false, address: "", at_home: false }; things = []; problem = ""; changed(); },
    parse: text => parseHomeRequest(text, things, status.linked),
    /** The answer to a request that parse() returned. */
    async carryOut(request) {
      if (request.action === "cannot") return request.why;
      if (request.action === "which") return `Which one do you mean: ${request.names.join(", ")}?`;
      if (request.action === "do") return act([...request.ids], request.verb, request.value);
      await look(); if (problem) return `I could not reach your home. ${problem}`;
      return tellWords(request, request.action === "on" ? things : request.ids.map(find).filter(Boolean));
    },
  });
}
