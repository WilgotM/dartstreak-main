import type { Lane, Shot } from "./lane";
import type { Play } from "./session";

export const venues = ["cove", "islands", "aurora"] as const;
export type Venue = (typeof venues)[number];

export type View = { venue: Venue } & (
  | { mode: "menu"; easy: boolean }
  | {
      mode: "play";
      frame: HTMLDivElement;
      lane: Lane;
      mask: number;
      player: number;
      aim: Shot | null;
      play: Play | null;
      overhead: boolean;
      started: number;
      revealed: boolean;
    }
);
export const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
