import { DARTBOARD_NUMBERS, scoreDartbotPoint } from "@/lib/trainingDartbot";
import type { BoardDart } from "@/features/scoring/autodarts";

export const sizes = [3, 5, 7] as const;
export type Size = (typeof sizes)[number];
export const levels = ["easy", "medium", "hard"] as const;
export type Level = (typeof levels)[number];
export type Options = { size: Size; level: Level };
export type Point = { x: number; y: number };
export type Dart = { point: Point | null; label: string; approximate?: boolean };
export type Class = 1 | 2 | 3;
export type Ship = Point & {
  id: number;
  owner: number;
  kind: Class;
  damage: number;
  angle: number;
};
export const shipName = { 1: "speedboat", 2: "submarine", 3: "carrier" } as const;
export const colours = [
  "#46d2ff",
  "#ff5776",
  "#ffd466",
  "#70ebac",
  "#c599ff",
  "#ff995b",
  "#ff98d5",
  "#daf579",
];
export const radius = 170; // millimetres from bull to the outside of the double wire
export const tolerance = { easy: 23, medium: 14.5, hard: 0 };
export const circle = 2 * Math.PI;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const origin = { x: 0, y: 0 };
export const miss: Dart = { point: null, label: "MISS" };
export const degrees = (rad: number) => (rad * 180) / Math.PI;
export const polar = (angle: number, r: number) => ({
  x: Math.sin(angle) * r,
  y: -Math.cos(angle) * r,
});
export const bearing = ({ x, y }: Point) => (Math.atan2(x, -y) + circle) % circle;
export const afloat = (s: Ship) => s.damage < s.kind;

export function shot(p: Point): Dart {
  const { label, score } = scoreDartbotPoint(p.x, p.y);
  return score ? { point: p, label } : miss;
}
export function fromBoard(dart: BoardDart): Dart {
  if (!dart.score) return miss;
  if (dart.point) {
    const point = {
      x: ((dart.point.x - 100) * radius) / 83,
      y: ((dart.point.y - 100) * radius) / 83,
    };
    // A calibrated hit on the outer wire can round a fraction beyond 170 mm.
    const d = distance(point, origin);
    if (d > radius) {
      point.x *= radius / d;
      point.y *= radius / d;
    }
    return { point, label: dart.label };
  }
  // Older board snapshots can carry only a segment. Mark the approximation
  // so that the player can reposition that dart with the correction control.
  const i = DARTBOARD_NUMBERS.indexOf(dart.segment);
  const r =
    i < 0
      ? dart.score === 50
        ? 0
        : 11
      : dart.multiplier === 2
        ? 166
        : dart.multiplier === 3
          ? 103.4
          : 133;
  return {
    point: polar((Math.max(0, i) * Math.PI) / 10, r),
    label: dart.label,
    approximate: true,
  };
}

// These convex deck outlines are also used by the SVG renderer. On Hard
// the pointed bow, sides and stern are the actual hit boundary.
export const hulls: Record<Class, [number, number][]> = {
  1: [
    [-9, -4.2],
    [-2, -5.7],
    [4, -4.1],
    [9, 0],
    [4, 4.1],
    [-2, 5.7],
    [-9, 4.2],
  ],
  2: [
    [-16, -3],
    [-13, -5],
    [8, -5],
    [14, -3],
    [16, 0],
    [14, 3],
    [8, 5],
    [-13, 5],
    [-16, 3],
  ],
  3: [
    [-24, -4],
    [-22, -6],
    [18, -6],
    [24, -3],
    [24, 3],
    [18, 6],
    [-22, 6],
    [-24, 4],
  ],
};
export function onDeck(ship: Ship, point: Point) {
  const dx = point.x - ship.x,
    dy = point.y - ship.y;
  const c = Math.cos(ship.angle),
    s = Math.sin(ship.angle);
  const x = dx * c + dy * s,
    y = dy * c - dx * s;
  const outline = hulls[ship.kind];
  return outline.every(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length];
    return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= -1e-6;
  });
}

// A direct hit beats a neighbouring ship's tolerance circle. In overlapping
// circles one dart can damage only the closest live target.
export function target(ships: Ship[], level: Level, point: Point) {
  let best: Ship | undefined;
  let range = tolerance[level];
  for (const ship of ships) {
    if (!afloat(ship)) continue;
    if (onDeck(ship, point)) return ship;
    const d = distance(ship, point);
    if (d <= range) {
      range = d;
      best = ship;
    }
  }
  return best;
}

const manifest: Record<Size, Class[]> = {
  3: [3, 2, 1],
  5: [3, 2, 2, 1, 1],
  7: [3, 3, 2, 2, 1, 1, 1],
};
export const extent = { 1: 10, 2: 16.5, 3: 24.5 };
// On crowded boards the enclosing circles of two long, slender ships
// can overlap. Test their oriented decks before rejecting the position.
function clearDeck(a: Ship, b: Ship) {
  if (distance(a, b) > extent[a.kind] + extent[b.kind] + 2) return true;
  const reach = (ship: Ship, axis: number) =>
    Math.abs(Math.cos(ship.angle - axis)) * Math.ceil(extent[ship.kind]) +
    Math.abs(Math.sin(ship.angle - axis)) * 6;
  return [a.angle, b.angle, a.angle + Math.PI / 2, b.angle + Math.PI / 2].some((axis) => {
    const gap = Math.abs((a.x - b.x) * Math.cos(axis) + (a.y - b.y) * Math.sin(axis));
    return gap > reach(a, axis) + reach(b, axis) + 2;
  });
}
export function deploy(count: number, size: Size, seed: number) {
  // A match has one layout. React remounts, editing and undo never reroll it.
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const crew = Array.from({ length: count }, (_, i) => i);
  const spread = Math.min(62, 222 / Math.sqrt(count * size));
  const ships: Ship[] = [];
  for (const kind of manifest[size]) {
    for (let i = crew.length - 1; i > 0; i--) {
      const other = Math.floor(random() * (i + 1));
      [crew[i], crew[other]] = [crew[other], crew[i]];
    }
    for (const owner of crew) {
      const angle = random() * circle;
      let centre: Point | undefined;
      for (let i = 0; i < 320; i++) {
        const p = polar(random() * circle, Math.sqrt(random()) * (radius - extent[kind] - 1));
        const candidate = { ...p, kind, owner, id: ships.length, angle, damage: 0 };
        if (
          ships.every((s) => (i >= 110 || distance(p, s) >= spread) && clearDeck(candidate, s))
        ) {
          centre = p;
          break;
        }
      }
      if (!centre) return staggeredFleet(count, size, random);
      ships.push({ ...centre, kind, owner, id: ships.length, angle, damage: 0 });
    }
  }
  return ships;
}

// A bounded packing for very crowded draws. Independently rotated rings
// leave room for all 56 hulls even when their headings happen to line up.
function staggeredFleet(count: number, size: Size, random: () => number) {
  const fleet: Ship[] = [];
  for (const kind of [3, 2, 1] as const) {
    const total = manifest[size].filter((n) => n === kind).length * count;
    const offset = random() * circle;
    const first = Math.floor(random() * count);
    for (let i = 0; i < total; i++) {
      const inner = i >= 16;
      const r = kind === 3 ? 144 : kind === 2 ? 100 : inner ? 32 : 61;
      const angle =
        offset + circle * (inner ? (i - 16) / (total - 16) : i / Math.min(total, 16));
      fleet.push({
        ...polar(angle, r),
        kind,
        owner: (i + first) % count,
        id: fleet.length,
        angle: random() * circle,
        damage: 0,
      });
    }
  }
  return fleet;
}
