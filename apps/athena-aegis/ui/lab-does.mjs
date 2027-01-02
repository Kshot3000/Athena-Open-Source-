/**
 * LAB-TALK-1: does what was said beside the molecules, the physics playground,
 * the real places and the coding blocks. The sentences are read in
 * lab-talk.mjs, without a model. Read by views-does.mjs when one of these pages
 * was spoken of.
 */
import { codingTalk, moleculeTalk, physicsTalk, placesTalk } from "./lab-talk.mjs";
import { physicsNext } from "./press-next.mjs";
import { moleculeNext } from "./view-next.mjs";

/** @param {object} app what the app lends, as in views-does.mjs */
export function labTalking(app) {
  const { answerLocally, awake, molecules, physics, places, coding, root, viewLately, phone } = app, wait = ms => new Promise(done => setTimeout(done, ms));
  const put = (t, content, words, source, options, keep) => { answerLocally(t, content, words, source, options); if (keep) viewLately.set(t.messages.at(-1), keep); return true; };
  /** Presses a button of a page once it can be pressed. `want` is how it shall stand. */
  async function press(page, data, name, want) {
    const find = () => root(page).querySelector(`[data-${data}="${name}"]`), ready = () => { const node = find(); return node && !node.disabled && !node.hidden; }; for (let n = 0; n < 8 && !ready(); n++) await wait(100); if (!ready()) return false;
    const node = find(); if (want === undefined || (node.getAttribute("aria-pressed") === "true") !== want) node.click(); return true;
  }

  async function onMolecule(content, t, held, options, draft) {
    if (!await awake(molecules, t, draft)) return true; const id = (molecules.isOpen && molecules.molecule?.id) || held?.id, got = moleculeTalk(content, { id }) ?? older(moleculeNext(content, { id })); if (!got || got.do === "stop" && !molecules.touring) return null;
    if (got.open) { await app.handleMoleculeRequest(got.open, content, t, options); return true; } const tell = words => put(t, content, words, "molecule", options, { id });
    if (got.ask === "size") { if (!molecules.isOpen) molecules.open({ id }); for (let n = 0; n < 30 && !molecules.size; n++) await wait(100); return tell(molecules.size || "This one is a piece of a crystal. The real one goes on as far as the crystal does."); }
    // The drawing may still be on its way: she answers at once, and it turns as soon as it is there.
    if (["in", "out", "turn"].includes(got.do)) { if (!molecules.isOpen) molecules.open({ id }); void molecules.does(got); return tell(got.say); }
    if (got.do && got.do !== "list") { if (!molecules.isOpen) { molecules.open({ id }); } if (got.do === "tour") { put(t, content, got.say, "molecule", { ...options, silent: true }, { id }); molecules.does(got); return true; } const done = await molecules.does(got); return tell(done === false ? "I can't show that here." : typeof done === "string" ? done : got.say); }
    return tell(got.say);
  }
  const older = now => now?.open ? { open: now.open } : now?.answer ? { say: now.answer } : null;

  async function onPhysics(content, t, held, options, draft) {
    if (!await awake(physics, t, draft)) return true; const state = physics.isOpen ? physics.state : { kind: held?.scene, world: held?.world ?? "earth" }; if (!state.kind) return null; const now = { scene: state.kind, world: state.world };
    const got = physicsTalk(content, state) ?? physicsNext(content, now); if (!got) return null;
    if (got.open && !got.say) { await app.handlePhysicsRequest(got.open, content, t, options); return true; }
    if (got.open || got.press && !physics.isOpen) physics.open(got.open ?? now);
    let words = got.say; if (got.press && !await press("physics", "physics", got.press, got.want === "off" ? undefined : got.want)) words = got.off || "That is not possible just now.";
    return put(t, content, words, "physics", options, got.open ?? now);
  }

  async function onPlaces(content, t, options, draft) {
    if (!await awake(places, t, draft)) return true; const got = placesTalk(content, { place: places.chosen, scan: places.ownScan, phone }); if (!got) return null;
    if (got.open) { await app.handlePlacesRequest(got.open, content, t, options); return true; } if (got.scan) { places.open({ scan: true }); return put(t, content, got.say, "places", options); }
    if (got.press || got.do) { if (!places.isOpen) { if (got.want === false) return null; places.open({}); } put(t, content, got.say, "places", options); for (let n = 0; n < 60 && !places.scene; n++) await wait(100); if (got.press) await press("places", "places", got.press, got.want); else places.does(got.do); return true; }
    return put(t, content, got.say, "places", options);
  }

  async function onCoding(content, t, options, draft) {
    if (!await awake(coding, t, draft)) return true; const got = codingTalk(content, coding.state); if (!got) return null; const moves = got.press || got.tab || got.goto; if (moves && !coding.isOpen) await coding.open();
    const told = moves ? coding.does(got) : "";
    return put(t, content, told === "empty" ? "Press Go first, then there is a picture to keep." : got.goto && told ? `Puzzle ${got.goto}. ${told}` : got.say, "coding", options);
  }

  return Object.freeze({
    /** What follows on the page's last answer: `near` is from near-talk.mjs. */
    more(content, t, near, options, draft) {
      const { source } = near.message, held = viewLately.get(near.message), page = { molecule: molecules, physics, places, coding }[source];
      // After an answer of her model "next" and "stop" are for the page only while it is open.
      if (!near.now && !page.isOpen && content.trim().split(/\s+/).length < 3) return null;
      return source === "molecule" ? onMolecule(content, t, held, options, draft) : source === "physics" ? onPhysics(content, t, held, options, draft) : source === "places" ? onPlaces(content, t, options, draft) : onCoding(content, t, options, draft);
    },
  });
}
