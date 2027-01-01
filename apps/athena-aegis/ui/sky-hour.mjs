// SKY-HOUR-1: the sky over Olympus follows the owner's real day. The first
// light and the sunset glow behind the temple while they happen outside, and
// tonight's Moon stands above Athena with its true shape, turned as it is
// turned over the owner's town.
//
// Where the owner is comes from the place chosen in Night sky, or else from
// the city of the PC's time zone. Nothing is asked of the internet: the Sun
// and the Moon are worked out here (sky-math.mjs). It always stays a night
// scene, because the words on it must be easy to read at every hour.
//
// This file only says how the sky looks. night.mjs draws it.

const clamp = n => Math.max(0, Math.min(1, n));
const rise = (from, to, x) => { const t = clamp((x - from) / (to - from)); return t * t * (3 - 2 * t); };
/** 0 below `from`, 1 at `top`, 0 again above `to`. */
const swell = (from, top, to, x) => x < top ? rise(from, top, x) : 1 - rise(top, to, x);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const size = Math.hypot(...v) || 1; return v.map(n => n / size); };
const sum = (...parts) => [0, 1, 2].map(i => parts.reduce((n, [colour, much]) => n + colour[i] * much, 0));

/** Colours of the light at the horizon, of the blush over it, and of the air above both. */
const LOW = { morning: [.48, .305, .18], evening: [.52, .275, .09], violet: [.15, .085, .25], day: [.05, .16, .27] };
const BLUSH = { morning: [.225, .11, .195], evening: [.245, .075, .16], violet: [.095, .055, .20], day: [.02, .08, .15] };
const HIGH = { violet: [.018, .012, .050], day: [.008, .040, .085] };

/** The sky as it has always been: deep night with no Moon. */
export const PLAIN = Object.freeze({ low: [0, 0, 0], blush: [0, 0, 0], high: [0, 0, 0], sun: .8, stars: 1, moon: 0, aurora: 0, river: 0 });

/**
 * The light in the sky for a height of the Sun in degrees.
 * @param {number} sunAlt
 * @param {boolean} morning whether the Sun is on its way up
 */
export function lightOf(sunAlt, morning) {
  const golden = swell(-9, -1, 9, sunAlt), violet = swell(-18, -7, 2, sunAlt), day = rise(-1, 14, sunAlt);
  return {
    low: sum([morning ? LOW.morning : LOW.evening, golden], [LOW.violet, violet], [LOW.day, day]),
    blush: sum([morning ? BLUSH.morning : BLUSH.evening, golden], [BLUSH.violet, violet], [BLUSH.day, day]),
    high: sum([HIGH.violet, violet], [HIGH.day, day]),
    // Along the horizon from left to right: it comes up on one side of the temple and goes down on the other.
    sun: morning ? .66 : .84,
    stars: 1 - .55 * rise(-12, 4, sunAlt)
  };
}

/** A direction in the sky as someone sees it who looks at the Moon: right, up, towards them. */
function seenFrom(ahead) {
  const right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead);
  return v => [dot(v, right), dot(v, up), -dot(v, ahead)];
}

/**
 * How the sky looks at one moment.
 * @param {object} sky skyAt(...) of sky-math.mjs
 * @param {object} near closeUp(sky, "Moon")
 * @param {boolean} morning
 */
export function hourOf(sky, near, morning) {
  const { Moon } = sky.bodies, turn = seenFrom(Moon.dir);
  return {
    ...lightOf(sky.sunAlt, morning),
    // Up, and no longer in the haze. By day it is as pale as it is outside.
    moon: rise(-.5, 5, Moon.alt) * (1 - .55 * rise(-6, 6, sky.sunAlt)),
    // As bright as it is in a dark sky, for the skies of skies.mjs.
    full: rise(-.5, 5, Moon.alt),
    face: [near.east, near.pole, near.prime].flatMap(turn), sunward: turn(near.sun),
    sunAlt: sky.sunAlt, morning, lit: Moon.lit, alt: Moon.alt, az: Moon.az, south: sky.place.lat < 0, phase: sky.moonPhase
  };
}

/**
 * Where the Moon stands in the free sky above Athena: low at the sides while
 * it rises and sets, high in the middle when it is high outside.
 * @param {{ alt: number, az: number, south?: boolean }} moon
 * @param {{ left: number, right: number, top: number, bottom: number }} room
 * @param {number} radius
 */
export function moonSpot({ alt, az, south = false }, room, radius) {
  const high = Math.sin(clamp(alt / 65) * Math.PI / 2), east = Math.sin(az * Math.PI / 180) * (south ? -1 : 1);
  const middle = (room.left + room.right) / 2, reach = Math.max(0, (room.right - room.left) / 2 - radius);
  const from = room.top + radius, to = Math.max(from, room.bottom - radius);
  return { x: middle - east * reach * (1 - high * .55), y: to + (from - to) * high };
}

/** Moves one look a step towards another, so that nothing in the sky ever jumps. */
export function easeSky(now, next, much) {
  const to = (a, b) => a + (b - a) * much;
  const mix = name => now[name].map((n, i) => to(n, next[name][i]));
  return { ...next, low: mix("low"), blush: mix("blush"), high: mix("high"), sun: to(now.sun, next.sun), stars: to(now.stars, next.stars), aurora: to(now.aurora ?? 0, next.aurora ?? 0), river: to(now.river ?? 0, next.river ?? 0), moon: to(now.moon, next.moon) };
}

/**
 * Reads the real sky for the owner's place, once a minute.
 * @param {{ place: () => object | null, now?: () => Date }} host
 */
export async function readSky({ place, now = () => new Date() }) {
  const sky = await import("./sky-math.mjs");
  return () => {
    const date = now(), at = place(sky) ?? sky.placeFromZone(Intl.DateTimeFormat().resolvedOptions().timeZone), here = sky.skyAt(date, at);
    const morning = sky.sunAltitude(new Date(date.getTime() + 600_000), at) > here.sunAlt;
    return { ...hourOf(here, sky.closeUp(here, "Moon"), morning), name: sky.phaseName(here.moonPhase) };
  };
}
