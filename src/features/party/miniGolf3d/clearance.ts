import type { SkyHole } from "./courses";

// Reserve room for the rails and chase camera beyond both edges of every bend.
export function roomBounds(hole: SkyHole) {
  let back = -51,
    side = 34;
  for (const { centre, width } of hole.route) {
    back = Math.min(back, centre.z - width - 9);
    side = Math.max(side, Math.abs(centre.x) + width + 13);
  }
  return { back, side };
}

// Include the whole swept disk, passenger cabins and supports, even between ticks.
export function wheelX(hole: SkyHole, preferred: number, z: number, radius: number) {
  const sign = Math.sign(preferred);
  let distance = Math.abs(preferred);
  for (const { centre, width } of hole.route) {
    if (Math.abs(centre.z - z) < width + 5)
      distance = Math.max(distance, sign * centre.x + width + radius + 3);
  }
  return sign * distance;
}
