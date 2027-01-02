import type { BoardDart } from "@/features/scoring/autodarts";
import { DARTBOARD_NUMBERS, scoreDartbotPoint } from "@/lib/trainingDartbot";

// Unit radius at the outside of the double ring, positive y towards 3.
export interface Shot {
  x: number;
  y: number;
  label: string;
  estimated?: boolean;
}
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
