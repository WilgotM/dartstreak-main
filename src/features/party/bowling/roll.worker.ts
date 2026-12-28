import { suggest } from "./aim";
import { fullRack, type Lane, type Shot } from "./lane";
import { simulate, type Flight } from "./physics";

export type RollRequest = { id: number; lane: Lane; shot: Shot; mask: number };
export type RollResult = { id: number; flight: Flight; guide: Shot };

// Only pass lane geometry and throw coordinates. The game, physical board
// queue, player identities and all scoring decisions stay on the main thread.
self.onmessage = ({ data }: MessageEvent<RollRequest>) => {
  const { id, lane, shot, mask } = data;
  const flight = simulate(lane, shot, mask);
  const guide = suggest(lane, flight.after || fullRack);
  self.postMessage({ id, flight, guide } satisfies RollResult);
};
