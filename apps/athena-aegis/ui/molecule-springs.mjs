/**
 * MOLECULES-2: a molecule that gives. Atoms are joined by springs whose
 * resting lengths are read off the shape: stiff ones along the bonds, softer
 * ones across the angles, weak ones over the next bond. Pull one atom and the
 * rest follow; let go and it swings back. A picture of how molecules bend and
 * tremble, not a calculation of the forces in a real one. Pure.
 */
const TINY = 1e-6, GIVE = 0.45, REACH = 1.16, drift = [0, 0, 0];

export function createSprings(molecule, { chance = Math.random } = {}) {
  const many = molecule.atoms.length, rest = new Float32Array(many * 3), at = new Float32Array(many * 3), was = new Float32Array(many * 3), speed = new Float32Array(many * 3), light = new Float32Array(many), springs = [], seen = new Set();
  molecule.atoms.forEach((a, i) => { rest.set(a.at, i * 3); light[i] = a.symbol === "H" ? 1 : 0.35; }); at.set(rest);
  const near = molecule.atoms.map((a, i) => a.near.map(b => b.a === i ? b.b : b.a)), key = (a, b) => a < b ? a * many + b : b * many + a;
  const join = (a, b, hold) => { if (a === b || seen.has(key(a, b))) return; seen.add(key(a, b)); springs.push([a, b, Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1], rest[a * 3 + 2] - rest[b * 3 + 2]), hold]); };
  near.forEach((list, i) => list.forEach(j => join(i, j, 0.95)));
  near.forEach((list, i) => list.forEach(j => near[j].forEach(k => join(i, k, 0.4))));
  near.forEach((list, i) => list.forEach(j => near[j].forEach(k => near[k].forEach(l => join(i, l, 0.12)))));
  let awake = 0;
  /** The held atom goes to the hand, as far as its bonds reach. */
  function hold({ i, to }) {
    for (let k = 0; k < 3; k++) at[i * 3 + k] = to[k];
    for (const j of near[i]) {
      const long = Math.hypot(rest[i * 3] - rest[j * 3], rest[i * 3 + 1] - rest[j * 3 + 1], rest[i * 3 + 2] - rest[j * 3 + 2]) * REACH, now = Math.hypot(at[i * 3] - at[j * 3], at[i * 3 + 1] - at[j * 3 + 1], at[i * 3 + 2] - at[j * 3 + 2]);
      if (now > long) for (let k = 0; k < 3; k++) at[i * 3 + k] = at[j * 3 + k] + (at[i * 3 + k] - at[j * 3 + k]) * long / now;
    }
  }
  /** Pulled by one atom the shape stays about where it stands: its middle gives
   *  a little and no more, so that the atom bends it instead of carrying it off. */
  function holdMiddle() {
    for (let k = 0; k < 3; k++) drift[k] = 0;
    for (let k = 0; k < many * 3; k++) drift[k % 3] += (at[k] - rest[k]) / many;
    const far = Math.hypot(...drift); if (far <= GIVE) return;
    const back = 1 - GIVE / far; for (let k = 0; k < many * 3; k++) at[k] -= drift[k % 3] * back;
  }
  /** One small step. `grab` is { i, to } while the owner holds an atom; `warm`
   *  is how hard the atoms tremble, 0 for not at all. */
  function step(seconds, { grab = null, warm = 0 } = {}) {
    const dt = Math.min(0.033, Math.max(0.004, seconds)), slow = Math.exp(-dt * 2.6), kick = warm * Math.sqrt(dt); was.set(at);
    for (let k = 0; k < many * 3; k++) {
      const i = k / 3 | 0; speed[k] = speed[k] * slow + (rest[k] - at[k]) * dt * 14 + (kick ? (chance() + chance() + chance() - 1.5) * kick * light[i] : 0); at[k] += speed[k] * dt;
    }
    for (let pass = 0; pass < 8; pass++) {
      if (grab) hold(grab);
      for (const [a, b, long, hold] of springs) {
        const x = at[b * 3] - at[a * 3], y = at[b * 3 + 1] - at[a * 3 + 1], z = at[b * 3 + 2] - at[a * 3 + 2], now = Math.sqrt(x * x + y * y + z * z) || TINY, wa = grab?.i === a ? 0 : light[a], wb = grab?.i === b ? 0 : light[b], pull = (now - long) / now * hold / (wa + wb || 1);
        at[a * 3] += x * pull * wa; at[a * 3 + 1] += y * pull * wa; at[a * 3 + 2] += z * pull * wa; at[b * 3] -= x * pull * wb; at[b * 3 + 1] -= y * pull * wb; at[b * 3 + 2] -= z * pull * wb;
      }
      if (grab) holdMiddle();
    }
    let most = 0; for (let k = 0; k < many * 3; k++) { speed[k] = (at[k] - was[k]) / dt; most = Math.max(most, Math.abs(speed[k]), Math.abs(at[k] - rest[k]) * 4); }
    awake = most; return most;
  }
  return { at, rest, step, springs: springs.length, get still() { return awake < 0.02; }, settle() { at.set(rest); speed.fill(0); awake = 0; } };
}
