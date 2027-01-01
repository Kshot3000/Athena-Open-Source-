/** PHYSICS-2: how long things fall, with and without air. Apart from the bodies (physics-sim.mjs), because her answers need it at the start. */
/** Seconds to fall some metres with no air. Never lands with no gravity. */
export const fallTime = (metres, gravity) => gravity > 0 ? Math.sqrt(2 * metres / gravity) : Infinity;
/** What falls: a stone ball and a feather, with what the air can push on. */
export const FALLERS = Object.freeze({ ball: { mass: 7, face: 0.47 * 0.0366 }, feather: { mass: 0.0002, face: 1.2 * 0.002 } });
/** The speed at which air carries a thing's whole weight, in metres a second. */
export const topSpeed = ({ mass, face }, gravity, air) => air > 0 ? Math.sqrt(2 * mass * gravity / (air * face)) : Infinity;
/** Metres fallen after some seconds, through still air (the exact answer). */
export function fallenInAir(thing, gravity, air, seconds) {
  const top = topSpeed(thing, gravity, air); if (!Number.isFinite(top) || top > 1e4) return gravity * seconds * seconds / 2;
  const x = gravity * seconds / top; return top * top / gravity * (x > 20 ? x - Math.LN2 : Math.log(Math.cosh(x)));
}
/** Seconds to fall some metres through air. */
export function fallTimeInAir(thing, metres, gravity, air) {
  const top = topSpeed(thing, gravity, air); if (!Number.isFinite(top) || !(gravity > 0)) return fallTime(metres, gravity);
  const x = gravity * metres / top ** 2; return top / gravity * (x > 20 ? x + Math.LN2 : Math.acosh(Math.exp(x)));
}
