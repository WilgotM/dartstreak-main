import { worlds, type Tour } from "./adventure";

export const choices = [...worlds, "adventure"] as const;
export type Selection = Tour | "adventure";
export function cover(key: Selection) {
  return key === "sky" ? 2 : key === "neon" ? 4 : 0;
}

export const courseImage = (name: string, small = false) =>
  `/mini-golf-3d/views/${name}${small ? "-sm" : ""}.webp`;

