import type { Shot } from "../dartPosition";
import type { Flight, Stone } from "./physics";

export const colours = ["#ff3041", "#ffbe13", "#008dff", "#24ba78", "#a267f5", "#ff7629", "#ed60bc", "#15cad3"];

export type View = { mode: "menu" } | {
  mode: "play";
  player: number;
  stones: Stone[];
  aim: Shot | null;
  overhead: boolean;
  flight: Flight | null;
  started: number;
  speed: number;
  revealed: boolean;
  finished: boolean;
};
