import type { Vector3 } from "three/webgpu";
import { clamp } from "../miniGolf/courses";
import { powerFor, rangeFor, strokeAt, type Stroke } from "../miniGolf/physics";
import { closestSection, type SkyHole } from "./courses";

const distanceScale = 31 / rangeFor(1);

export function shotScale(hole: SkyHole, start: Vector3) {
  const remaining = hole.route.at(-1).s - closestSection(hole, start).s;
  // Give the broad inner single bed useful resolution near the flag.
  return distanceScale * (0.32 + 0.68 * clamp((remaining - 6) / 6, 0, 1));
}
export function puttPower(hole: SkyHole, start: Vector3) {
  return powerFor(start.distanceTo(hole.cup) / shotScale(hole, start));
}

// Aim in the plane of the board. The camera and the physics use the same
// forward direction for this lie, including on the far side of the helix.
export function defaultAim(hole: SkyHole, p: Vector3): Stroke {
  const section = closestSection(hole, p);
  const remaining = hole.route.at(-1).s - section.s;
  const green = remaining < 12;
  const target = green
    ? hole.cup
    : (hole.route.find((s) => s.s >= section.s + 6)?.centre ?? hole.cup);
  const angle = Math.atan2(target.z - p.z, target.x - p.x) - hole.heading;
  const power = green
    ? puttPower(hole, p)
    : (hole.drive ?? (hole.name === "pinball" ? 0.74 : hole.name === "leap" ? 0.81 : 0.7));
  return strokeAt(angle, power);
}

// Ease errors near the suggested dart, leaving intentional bank shots,
// misses and full-power doubles intact. The score still shows the real hit.
export function assistedLaunch(hole: SkyHole, start: Vector3, shot: Stroke) {
  if (!shot.power) return shot;
  const target = defaultAim(hole, start);
  const delta = target.angle - shot.angle;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  const powerError = target.power - shot.power;
  const alignment = 1 - clamp((Math.abs(turn) - Math.PI / 15) / (Math.PI / 12), 0, 1);
  const precision = 1 - clamp((Math.abs(powerError) - 0.12) / 0.15, 0, 1);
  const strength = alignment * precision;
  const margin = clamp((162 / 170 - shot.power) / 0.06, 0, 1);
  return {
    angle: shot.angle + turn * 0.5 * strength,
    power: shot.power + powerError * 0.4 * strength * margin,
  };
}
