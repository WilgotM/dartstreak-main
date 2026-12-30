export type Putt<P> = { start: P; radius: number };

export const rollStep = 1 / 240;

// Integrate a putt at the midpoint speed of each step. Drives keep their
// original launch speed and power curve.
export function launchSpeed(range: number, drag: number, putting: boolean) {
  const speed = Math.sqrt(2 * drag * range);
  return putting ? Math.max(0, speed - (drag * rollStep) / 2) : speed;
}

// At the lip, project the remaining roll from the current velocity. A
// glancing putt has less room to stop than one crossing the full diameter.
export function stopsInCup(
  toX: number,
  toY: number,
  vx: number,
  vy: number,
  drag: number,
  radius: number,
  depth = 1,
) {
  const speed = Math.hypot(vx, vy);
  const now = Math.max(0, speed - (drag * rollStep) / 2);
  const remaining = (now * now) / (2 * drag);
  const scale = speed ? remaining / speed : 0;
  return (toX - vx * scale) ** 2 + ((toY - vy * scale) / depth) ** 2 <= radius ** 2;
}

// On level turf the dart's distance from bull maps linearly to roll distance.
// Keep a fixed scale for short putts, then fit the pin just inside the double.
// The radius is in course units, independent of screen size and camera zoom.
export function puttingRadius(distance: number, green: number) {
  return distance > 0 && distance <= green ? Math.max(green / 2, distance / 0.94) : null;
}

// Check every line from the ball to the opening, including its edges.
// Relative to the pin, the circle of possible positions at t runs from
// the whole cup (t=0) to the ball (t=1). Minimize the squared separation
// from the hazard minus the squared sum of the two radii.
export function blocksPutt(
  x: number,
  y: number,
  hx: number,
  hy: number,
  radius: number,
  cup: number,
) {
  const span = x * x + y * y - cup * cup;
  const along = x * hx + y * hy - cup * (radius + cup);
  const t = span > 0 ? Math.max(0, Math.min(1, along / span)) : 0;
  return (x * t - hx) ** 2 + (y * t - hy) ** 2 <= (radius + cup * (1 - t)) ** 2;
}
