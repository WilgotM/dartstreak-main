import { adventure, tours, worlds, type Tour } from "./adventure";

export const choices = [...worlds, "adventure"] as const;
export type Selection = Tour | "adventure";
export function cover(key: Selection) {
  return key === "sky" ? 2 : key === "neon" ? 4 : 0;
}

export function coverImage(key: Selection) {
  return key === "adventure" ? adventure[0].name : tours[key][cover(key)].name;
}

export type Track = "worlds" | "holes";

// Both directions are accessible at once on phone and desktop. On TV only
// the active row can move, even on the 40-hole adventure tour.
export function previewImages(tour: Selection, preview: number, track?: Track) {
  const courses = tour === "adventure" ? adventure : tours[tour];
  const index = choices.indexOf(tour);
  const name = courses[preview].name;
  const adjacent = new Set<string>();
  for (const d of [-1, 1]) {
    if (track !== "holes")
      adjacent.add(coverImage(choices[(index + d + choices.length) % choices.length]));
    if (track !== "worlds")
      adjacent.add(courses[(preview + d + courses.length) % courses.length].name);
  }
  adjacent.delete(name);
  return { name, adjacent };
}

export const courseImage = (name: string, small = false) =>
  `/mini-golf-3d/views/${name}${small ? "-sm" : ""}.webp`;

