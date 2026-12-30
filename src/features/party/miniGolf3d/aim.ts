import type { Vector3 } from "three/webgpu";
import { blocksPutt, puttingRadius } from "../miniGolf/putting";
import { clamp } from "../miniGolf/courses";
import { powerFor, rangeFor, strokeAt, type Stroke } from "../miniGolf/physics";
import { closestSection, cupRadius, radius as ballRadius, type SkyHole } from "./courses";
import { contacts } from "./collisions";

const distanceScale = 31 / rangeFor(1);
const approachLength = 12;

// The scoring radius occupies this fraction of the shorter side of the
// play area. Both the overhead camera and the SVG use the same scale.
export const puttFraction = 0.34;

export function puttRadius(hole: SkyHole, start: Vector3) {
  // A nearby bridge or a slope can be close to the pin in plan view.
  if (Math.abs(start.y - hole.cup.y) > 1e-6) return null;
  const { cup } = hole;
  const board = puttingRadius(start.distanceTo(cup), 4.4);
  if (!board) return null;
  // At the foot of a slope the nearest cross-section can be level
  // while the actual turf touching the ball still has a grade.
  const { ground, sample } = contacts(hole);
  sample(start);
  if (
    !ground.section ||
    hole.route.at(-1).s - ground.section.s >= approachLength ||
    Math.abs(ground.point.y + ballRadius - cup.y) > 1e-6
  )
    return null;
  const blocked = (centre: Vector3, radius: number) =>
    blocksPutt(
      start.x - cup.x,
      start.z - cup.z,
      centre.x - cup.x,
      centre.z - cup.z,
      radius,
      cupRadius,
    );
  for (const { origin, radius } of hole.pads) {
    if (Math.abs(origin.y - start.y) <= 0.6 && blocked(origin, radius)) return null;
  }
  for (const { centre, radius, height } of hole.posts) {
    if (start.y < centre.y || start.y > centre.y + height + ballRadius) continue;
    if (blocked(centre, radius + ballRadius)) return null;
  }
  return board;
}

export function shotScale(hole: SkyHole, start: Vector3) {
  const remaining = hole.route.at(-1).s - closestSection(hole, start).s;
  // Give the broad inner single bed useful resolution near the flag.
  return distanceScale * (0.32 + 0.68 * clamp((remaining - 6) / 6, 0, 1));
}
export function puttPower(hole: SkyHole, start: Vector3) {
  const distance = start.distanceTo(hole.cup);
  const board = puttRadius(hole, start);
  return board ? distance / board : powerFor(distance / shotScale(hole, start));
}

// Aim in the plane of the board. The camera and the physics use the same
// forward direction for this lie, including on the far side of the helix.
export function defaultAim(hole: SkyHole, p: Vector3): Stroke {
  const section = closestSection(hole, p);
  const remaining = hole.route.at(-1).s - section.s;
  const green = remaining < approachLength;
  const target = green
    ? hole.cup
    : (hole.route.find((s) => s.s >= section.s + 6)?.centre ?? hole.cup);
  const angle = Math.atan2(target.z - p.z, target.x - p.x) - hole.heading;
  const power = green
    ? puttPower(hole, p)
    : (hole.drive ?? (hole.name === "pinball" ? 0.74 : hole.name === "leap" ? 0.81 : 0.7));
  return strokeAt(angle, power);
}
