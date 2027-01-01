// PHONE-SKY-1: the sky behind the orb on a phone. The phone keeps a still
// picture, because drawing the night live would cost its battery. But it is the
// picture of the owner's own hour, or of the sky he picked (skies.mjs). Each was
// drawn once by the PC's own night (release/olympus/still.mjs), only the one that
// is needed is loaded, and one goes over into the next without a jump.

/** Every picture there is: assets/olympus/phone-<name>.webp. */
export const PHONE_SKIES = Object.freeze(["night", "milkyway", "aurora", "dawn", "sunset", "dusk", "day"]);

/**
 * Which picture shows this sky.
 * @param {string} id the sky the owner picked (skies.mjs)
 * @param {{ sunAlt?: number, morning?: boolean }} hour hourOf() of sky-hour.mjs
 */
export function stillOf(id, { sunAlt = -90, morning = false } = {}) {
  if (id !== "outside" && PHONE_SKIES.includes(id)) return id;
  return sunAlt > 7 ? "day" : sunAlt > -5 ? morning ? "dawn" : "sunset" : sunAlt > -13 ? "dusk" : "night";
}

const loaded = async url => { const image = new Image(); image.src = url; await image.decode(); };

/** @param {HTMLElement} root .olympus; olympus.css draws what `data-sky` and `--phone-sky` say, and the night under it. */
export function createPhoneSky(root, { load = loaded, wait = ms => new Promise(done => setTimeout(done, ms)) } = {}) {
  let shown = "night", turn = 0;
  return async function show(name) {
    if (name === shown) return;
    const mine = ++turn, url = `./assets/olympus/phone-${name}.webp`;
    shown = name;
    if (name !== "night") try { await load(url); } catch { if (mine === turn) shown = ""; return; }
    if (mine !== turn) return;
    // The one that is there goes back into the night first.
    if (root.dataset.sky) { delete root.dataset.sky; await wait(900); }
    if (mine !== turn || name === "night") return;
    root.style.setProperty("--phone-sky", `url("${url}")`);
    root.dataset.sky = name;
  };
}
