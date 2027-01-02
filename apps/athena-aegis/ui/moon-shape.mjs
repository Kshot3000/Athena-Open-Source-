/** The lit part of the Moon: half a circle, and the curved edge of the light. 0 degrees is a new Moon, 180 a full one. */
export function phasePath(degrees, radius = 13) {
  const turn = ((degrees % 360) + 360) % 360, waxing = turn < 180, bulge = Math.cos(turn * Math.PI / 180) * radius;
  return `M0 ${-radius}A${radius} ${radius} 0 0 ${waxing ? 1 : 0} 0 ${radius}A${Math.abs(bulge).toFixed(2)} ${radius} 0 0 ${(bulge > 0) === waxing ? 0 : 1} 0 ${-radius}Z`;
}
