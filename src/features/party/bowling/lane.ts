import type { BoardDart } from "@/features/scoring/autodarts";
import { DARTBOARD_NUMBERS, scoreDartbotPoint } from "@/lib/trainingDartbot";

export const difficulties = ["easy", "classic", "pro"] as const;
export type Difficulty = (typeof difficulties)[number];
export const lengths = [3, 5, 10] as const;
export type Length = (typeof lengths)[number];

export interface Shot {
  x: number;
  y: number;
  label: string;
  estimated?: boolean;
}
export interface Lane {
  difficulty: Difficulty;
}

export const release = 6.45;
export const deck = 0.26;
export const head = 0.146;
export const radius = 0.1085;
export const halfLane = 0.5335;
export const fullRack = 1023;
export const pinHeight = 0.381;
export const centre = 0.145;
export const pins = Array.from({ length: 10 }, (_, i) => {
  const row = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3;
  const col = i - (row * (row + 1)) / 2;
  return { id: i, bit: 1 << i, x: (col - row / 2) * 0.3048, z: -row * 0.26396 };
});
export const count = (mask: number) => pins.filter((p) => p.bit & mask).length;
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const miss: Shot = { x: 0, y: 0, label: "MISS" };
export function shotAt(x: number, y: number): Shot {
  const hit = scoreDartbotPoint(x * 170, y * 170);
  return hit.score ? { x, y, label: hit.label } : miss;
}
export function boardShot(dart: BoardDart): Shot {
  if (!dart.score) return miss;
  if (dart.point)
    return {
      x: (dart.point.x - 100) / 83,
      y: (dart.point.y - 100) / 83,
      label: dart.label,
    };
  const angle = (DARTBOARD_NUMBERS.indexOf(dart.segment) * Math.PI) / 10;
  const r =
    (dart.segment === 25
      ? dart.score === 50
        ? 0
        : 11
      : dart.multiplier === 2
        ? 166
        : dart.multiplier === 3
          ? 103.4
          : 133) / 170;
  return {
    x: dart.segment === 25 ? 0 : Math.sin(angle) * r,
    y: dart.segment === 25 ? -r : -Math.cos(angle) * r,
    label: dart.label,
    estimated: true,
  };
}

export const pocket = 0.075;
export const sensitivity = { easy: 0.62, classic: 0.76, pro: 1.03 };
export const targetRadius = 103.4 / 170;
export const powerAt = (x: number, y: number) => clamp((Math.hypot(x, y) * 170) / 162);
export const normalPower = powerAt(0, targetRadius);

// A fresh rack always has the same pocket. Difficulty changes only how
// strongly lateral errors steer the ball, and whether bumpers are raised.
export function makeLanes(length: Length, difficulty: Difficulty): Lane[] {
  return Array.from({ length }, () => ({ difficulty }));
}
export interface Line {
  entry: number;
  slope: number;
  speed: number;
  power: number;
  gutter: boolean;
  rail: boolean;
  miss: boolean;
}

// Faster rolls break later. At the centre of T20 the line reaches the
// 1–3 pocket at about five degrees, regardless of frame or player.
const hookAngle = 0.0824;
const offsetAt = (power: number) => pocket + (power - normalPower) * 0.26;

export function lineFor(lane: Lane, shot: Shot): Line {
  const power = powerAt(shot.x, shot.y);
  const delta = normalPower - power;
  const entry =
    shot.x * sensitivity[lane.difficulty] + offsetAt(power) + Math.max(0, shot.y) * 0.14;
  const limit = lane.difficulty === "easy" ? 0.425 : halfLane;
  const slope = (hookAngle + delta * 0.045) * clamp((limit - Math.abs(entry)) / 0.21);
  const rail = lane.difficulty === "easy" && Math.abs(entry) > limit;
  const off = shot.label === "MISS";
  return {
    entry: off
      ? shot.x < 0
        ? -0.75
        : 0.75
      : rail
        ? Math.sign(entry) * (2 * limit - Math.abs(entry))
        : entry,
    slope: rail ? entry / (release - head) : slope,
    speed: off ? 0 : 1.8 + power * (1.79 - 0.79 * power) * 8.1,
    power: off ? 0 : power,
    gutter: off || (!rail && Math.abs(entry) > halfLane),
    rail,
    miss: off,
  };
}

// Use one path for the aim guide and the moving ball. The tangent at the end
// also sets the initial velocity when the free rigid body enters the pin deck.
export function pathX(line: Line, z: number) {
  const t = clamp((release - z) / (release - head));
  if (line.gutter)
    return Math.sign(line.entry) * Math.min(0.65, (Math.abs(line.entry) + 0.2) * t);
  if (line.rail) {
    const signed = Math.sign(line.slope);
    const distance = (0.85 - Math.abs(line.entry)) * t;
    return signed * (0.425 - Math.abs(0.425 - distance));
  }
  const bend = (line.entry + line.slope * (release - head)) / 4;
  return t * line.entry + bend * (t - t ** 5);
}
export const approachMs = (line: Line) => (line.miss ? 0 : 1010 + (1 - line.power) * 920);

export function shotFor(lane: Lane, entry: number): Shot {
  const scale = sensitivity[lane.difficulty];
  const limit = lane.difficulty === "easy" ? 0.412 : 0.465;
  const offset = clamp(entry, -limit, limit);
  let power = normalPower;
  // Corner spares sometimes require more radius than the treble ring.
  for (let i = 0; i < 8; i++) {
    const x = (offset - offsetAt(power)) / scale;
    power = Math.max(normalPower, powerAt(x, 0.12));
  }
  const x = clamp((offset - offsetAt(power)) / scale, -0.94, 0.94);
  return shotAt(x, -Math.sqrt(Math.max(0, ((power * 162) / 170) ** 2 - x * x)));
}

export function recommended(lane: Lane, mask: number): Shot {
  if (mask === fullRack || !mask) return shotAt(0, -targetRadius);
  const first = pins.find((p) => mask & p.bit);
  return shotFor(lane, first.x + (head - first.z - 0.14) * hookAngle);
}
