import type { DartKind } from "@/lib/trainingCheckout";

export interface PadDart { score: number; label: string; kind: DartKind | "M" }
export const makePadDart = (value: number, multiplier: 1 | 2 | 3 = 1): PadDart => {
  if (value === 0) return { score: 0, label: "MISS", kind: "M" };
  if (value === 25) return { score: 25, label: "25", kind: "SB" };
  if (value === 50) return { score: 50, label: "BULL", kind: "DB" };
  const kind = multiplier === 3 ? "T" : multiplier === 2 ? "D" : "S";
  return { score: value * multiplier, label: `${kind}${value}`, kind };
};
